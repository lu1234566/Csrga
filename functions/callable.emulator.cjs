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
