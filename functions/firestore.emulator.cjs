const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test, before, after } = require('node:test');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, Timestamp, serverTimestamp } = require('node:module').createRequire(require.resolve('@firebase/rules-unit-testing'))('firebase/firestore');
const projectId = 'demo-mentoria360';
let environment;
const google = (email, verified = true) => ({ email, email_verified: verified, firebase: { sign_in_provider: 'google.com' } });
const user = (uid, token = google(uid + '@school.test')) => environment.authenticatedContext(uid, token).firestore();
const path = (db, name, id) => doc(db, name, id);
const signedStudent = { studentId: 'synthetic-1', classCode: '2MIN1' };
const item = () => ({
  ...signedStudent, authorUid: 'mentor', authorName: 'Mentor de teste', category: 'observation',
  occurredAt: '2026-03-01', summary: 'Observação fictícia', actionItems: '', followUpDate: '',
  followUpStatus: 'aberto', visibilityLevel: 'mentoria', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});

before(async () => {
  if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Execute somente com o emulador local.');
  environment = await initializeTestEnvironment({ projectId, firestore: { rules: readFileSync(join(__dirname, '../firestore.rules'), 'utf8') } });
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const role of ['coordenacao', 'mentor', 'professor', 'apoio_eventos']) {
      await setDoc(path(db, 'staff_profiles', role), { role, email: role + '@school.test', active: true, classCodes: ['2MIN1'] });
    }
    for (const [uid, email] of [['second', 'staff@group.test'], ['personal', 'pilot@example.test'], ['other', 'other@example.test'], ['suffix', 'staff@group.test.invalid']]) {
      await setDoc(path(db, 'staff_profiles', uid), { role: 'coordenacao', email, active: true });
    }
    await setDoc(path(db, 'institution', 'policy'), { domains: ['school.test', 'group.test'], personalEmail: 'pilot@example.test' });
    await setDoc(path(db, 'students', 'synthetic-1'), { classCode: '2MIN1' });
    await setDoc(path(db, 'students', 'synthetic-2'), { classCode: '3MIN1' });
    await setDoc(path(db, 'pei_records', 'synthetic-1'), { studentId: 'synthetic-1' });
    await setDoc(path(db, 'audit_logs', 'synthetic-1'), { actorUid: 'mentor' });
    await setDoc(path(db, 'timeline_records', 'fixture'), { ...item(), createdAt: Timestamp.fromMillis(100), updatedAt: Timestamp.fromMillis(100) });
  });
});
after(async () => { if (environment) await environment.cleanup(); });

test('anônimo não lê estudante', () => assertFails(getDoc(path(environment.unauthenticatedContext().firestore(), 'students', 'synthetic-1'))));
test('mentor autorizado grava filho sem regravar aluno', () => assertSucceeds(setDoc(path(user('mentor'), 'timeline_records', 'valid'), item())));
test('email não verificado é bloqueado', () => assertFails(setDoc(path(user('mentor', google('mentor@school.test', false)), 'timeline_records', 'unverified'), item())));
test('domínio diferente é bloqueado', () => assertFails(setDoc(path(user('mentor', google('mentor@external.test')), 'timeline_records', 'external'), item())));
test('autor diferente do UID é bloqueado', () => assertFails(setDoc(path(user('mentor'), 'timeline_records', 'author'), { ...item(), authorUid: 'professor' })));
test('aluno inexistente é bloqueado', () => assertFails(setDoc(path(user('mentor'), 'timeline_records', 'missing'), { ...item(), studentId: 'synthetic-missing' })));
test('turma declarada deve corresponder ao aluno', () => assertFails(setDoc(path(user('mentor'), 'timeline_records', 'mismatch'), { ...item(), studentId: 'synthetic-2' })));
test('mentor não grava turma não vinculada', () => assertFails(setDoc(path(user('mentor'), 'timeline_records', 'unassigned'), { ...item(), studentId: 'synthetic-2', classCode: '3MIN1' })));
test('createdAt é imutável', () => assertFails(updateDoc(path(user('mentor'), 'timeline_records', 'fixture'), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })));
test('acompanhamento permitido conserva createdAt', () => assertSucceeds(updateDoc(path(user('mentor'), 'timeline_records', 'fixture'), { followUpStatus: 'em_progresso', updatedAt: serverTimestamp() })));
test('PEI continua bloqueado no acesso direto inclusive para coordenação', () => assertFails(getDoc(path(user('coordenacao'), 'pei_records', 'synthetic-1'))));
test('cliente não cria nem altera auditoria inclusive para coordenação', async () => {
  const db = user('coordenacao');
  await assertFails(setDoc(path(db, 'audit_logs', 'browser-log'), { actorUid: 'coordenacao' }));
  await assertFails(updateDoc(path(db, 'audit_logs', 'synthetic-1'), { actorUid: 'coordenacao' }));
});
test('projeto é criado e atualizado por mentoria da turma', async () => {
  const db = user('mentor');
  const ref = path(db, 'academic_milestones', 'project-ok');
  await assertSucceeds(setDoc(ref, {
    ...signedStudent, type: 'cas', subjectArea: 'Arte', titleOrTopic: 'Projeto de teste', supervisorName: 'Equipe',
    stageStatus: 'em_andamento', nextDeadline: '', notes: '', updatedByUid: 'mentor',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(ref, { stageStatus: 'concluido', updatedAt: serverTimestamp() }));
});
test('professor cria apoio; mentoria modifica status sem regravar aluno', async () => {
  await assertSucceeds(setDoc(path(user('professor'), 'support_plans', 'support-ok'), {
    ...signedStudent, subject: 'História', hasPei: false, status: 'convocado', updatedByUid: 'professor',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(path(user('mentor'), 'support_plans', 'support-ok'), {
    status: 'concluido', updatedAt: serverTimestamp(), updatedByUid: 'mentor',
  }));
});

test('coordenação não pode contornar o cadastro nem ler recibo pelo cliente',async()=>{
  const db=user('coordenacao');
  await assertFails(setDoc(path(db,'students','direct-registration'),{
    fullName:'Estudante Fictício',raCode:'DIRECT-1234',institutionalEmail:'',classCode:'1MIN1',
    programStage:'MYP',academicYear:2027,status:'ativo',areasOfInterest:[],clubs:[],olympiads:[],
    hasPei:false,hasDietaryAlert:false,hasCareAlert:false,councilAlert:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
  }));
  await assertFails(getDoc(path(db,'registration_receipts','example')));
});

test('domínio secundário e exceção pessoal exigem Google verificado e perfil ativo', async () => {
  const attempt = (uid, email, suffix, verified = true) =>
    setDoc(path(user(uid, google(email,verified)), 'timeline_records', uid + '-' + suffix), { ...item(), authorUid: uid });
  for (const [uid, email] of [['second', 'staff@group.test'], ['personal', 'pilot@example.test']]) {
    await assertSucceeds(attempt(uid,email,'valid'));
    await assertFails(attempt(uid,email,'unverified',false));
  }
  for (const [uid, email] of [['other', 'other@example.test'], ['suffix', 'staff@group.test.invalid'], ['no-profile', 'pilot@example.test']]) {
    await assertFails(attempt(uid,email,'denied'));
  }
});
