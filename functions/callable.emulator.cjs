const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const project = 'demo-mentoria360';
if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Emulador local obrigatório.');
process.env.GCLOUD_PROJECT = project;
process.env.FIRESTORE_DATABASE_ID = '(default)';
const { getFirestore } = require('firebase-admin/firestore');
const { deleteApp, getApp } = require('firebase-admin/app');
const { readInstitutional } = require('./index.cjs');
const db = getFirestore();
const call = (uid, action, studentId) => readInstitutional.run({
  auth: uid ? { uid, token: { email: uid + '@school.test', email_verified: true, firebase: { sign_in_provider: 'google.com' } } } : undefined,
  data: { action, studentId },
});
const matches = (code) => err => err.code === code;
before(async () => {
  const batch = db.batch();
  const seed = (p, data) => batch.set(db.doc(p), data);
  seed('institution/policy', { domain: 'school.test' });
  for (const role of ['coordenacao', 'mentor', 'professor', 'apoio_eventos']) {
    seed('staff_profiles/synthetic-' + role, { role, email: 'synthetic-' + role + '@school.test', active: true, classCodes: ['2MIN1'] });
  }
  seed('staff_profiles/synthetic-coordenacao-leitura', { role: 'coordenacao', email: 'synthetic-coordenacao-leitura@school.test', active: true, classCodes: [] });
  seed('students/current', { classCode: '2MIN1', fullName: 'Pessoa Fictícia', councilSummary: 'Campo interno' });
  seed('students/transferred', { classCode: '3MIN1', fullName: 'Transferência Fictícia' });
  seed('pei_records/current', { studentId: 'current', peiSummary: 'Apoio fictício', accommodations: 'Adaptação teste' });
  for (const [id, sid, category] of [['ok', 'current', 'class_council'], ['stale', 'transferred', 'class_council'], ['restricted', 'current', 'incident']]) {
    seed('timeline_records/' + id, { studentId: sid, classCode: '2MIN1', category, visibilityLevel: 'geral', summary: 'Teste', internalField: 'Não exportar' });
    seed('dietary_alerts/' + id, { studentId: sid, classCode: '2MIN1', alertType: 'alergia_alimentar', description: 'Alerta fictício' });
  }
  await batch.commit();
});
after(async () => deleteApp(getApp()));
test('callable nega anônimo e conta sem perfil', async () => {
  await assert.rejects(call(null, 'dataset'), matches('unauthenticated'));
  await assert.rejects(call('not-allowed', 'dataset'), matches('permission-denied'));
});
test('professor só recebe o conjunto atual, sem PEI, ocorrência ou campos internos', async () => {
  const result = await call('synthetic-professor', 'dataset');
  assert.deepEqual(result.students.map(d => d.id), ['current']);
  assert.deepEqual(result.timelineRecords.map(d => d.id), ['ok']);
  assert.equal(result.timelineRecords[0].internalField, undefined);
  assert.equal(result.students[0].councilSummary, '');
  assert.deepEqual(result.peiRecords, {});
});
test('mentoria não lê PEI; coordenação lê com registro servidor', async () => {
  await assert.rejects(call('synthetic-mentor', 'pei', 'current'), matches('permission-denied'));
  assert.equal((await call('synthetic-coordenacao', 'pei', 'current')).studentId, 'current');
  const rows = await db.collection('audit_logs').where('action', '==', 'pei.read').get();
  assert.ok(rows.docs.some(d => d.data().actorUid === 'synthetic-coordenacao' && d.data().targetId === 'current'));
});
test('apoio recebe só restrições da turma atual e a exportação é auditada', async () => {
  const rows = await call('synthetic-apoio_eventos', 'dietary-export');
  assert.deepEqual(rows.map(r => r.id).sort(), ['ok', 'restricted']);
  const logs = await db.collection('audit_logs').where('action', '==', 'dietary.export').get();
  assert.ok(logs.docs.some(d => d.data().actorUid === 'synthetic-apoio_eventos'));
});
test('pauta do mentor não inclui matrícula transferida', async () => {
  assert.deepEqual((await call('synthetic-mentor', 'council-export')).map(d => d.id), ['ok']);
});

const { randomUUID } = require('node:crypto');
const { registerInstitutionalStudents } = require('./index.cjs');
const row = (ra, name, email='') => ({ line: 2, input: {name,ra,email,classCode:'SEM_TURMA',year:'2027',stage:'DP',status:'ativo',interests:'',clubs:'',olympiads:''} });
const sendRegistration = (role, rows, requestId=randomUUID(),source='batch') => registerInstitutionalStudents.run({
  auth: role ? {uid:'synthetic-'+role,token:{email:'synthetic-'+role+'@school.test',email_verified:true,firebase:{sign_in_provider:'google.com'}}} : undefined,
  data:{rows,requestId,source},
});
test('cadastro: anônimo, docente e conta sem perfil são negados', async ()=>{
  for (const role of [null,'professor','sem-perfil']) await assert.rejects(sendRegistration(role,[row('SEC-1234','Cadastro Teste')]), matches(role?'permission-denied':'unauthenticated'));
});
test('cadastro em lote persiste e aparece em nova leitura, repetição não duplica', async ()=>{
  const rows=[row('SYNC-1234','Cadastro Teste Um'),row('SYNC-5678','Cadastro Teste Dois','aluno@school.test')];
  const id=randomUUID();
  assert.deepEqual(await sendRegistration('coordenacao',rows,id),{count:2});
  assert.deepEqual(await sendRegistration('coordenacao',rows,id),{count:2});
  assert.equal((await call('synthetic-coordenacao-leitura','dataset')).students.filter(s=>s.raCode?.startsWith('SYNC-')).length,2);
  assert.equal((await db.collection('audit_logs').where('action','==','student.register').get()).size,1);
  await assert.rejects(sendRegistration('coordenacao',[row('OTHER-1234','Cadastro Teste Z')],id),matches('failed-precondition'));
});
test('cadastro é atômico e só grava uma requisição concorrente para o mesmo RA', async ()=>{
  await assert.rejects(sendRegistration('coordenacao',[row('SYNC-1234','Teste Repetido'),row('ATOM-1234','Não Gravar')]),matches('already-exists'));
  assert.equal((await db.collection('students').where('raCode','==','ATOM-1234').get()).size,0);
  const attempts=await Promise.allSettled(['Alfa','Beta'].map(name=>sendRegistration('coordenacao',[row('RACE-1234','Concorrente '+name)],randomUUID(),'manual')));
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(attempts.find(r=>r.status==='rejected').reason.code,'already-exists');
  assert.equal((await db.collection('students').where('raCode','==','RACE-1234').get()).size,1);
});
test('cadastro rejeita entrada nula e e-mail duplicado entre registros', async ()=>{
  await assert.rejects(sendRegistration('coordenacao',[null]),matches('invalid-argument'));
  await assert.rejects(sendRegistration('coordenacao',[row('MAIL-1234','Email Teste','ALUNO@SCHOOL.TEST')]),matches('already-exists'));
});
