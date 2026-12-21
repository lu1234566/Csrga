// Regras da base compartilhada contra o Firestore Emulator, com contas e dados fictícios.
// npm run test:rules  (abre o emulador do projeto demo-mentoria360, nunca o projeto real)
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test, before, after } = require('node:test');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc } =
  require('node:module').createRequire(require.resolve('@firebase/rules-unit-testing'))('firebase/firestore');

const projectId = 'demo-mentoria360';
let environment;
const token = (email, extra = {}) => ({ email, email_verified: true, firebase: { sign_in_provider: 'google.com' }, ...extra });
const as = (uid, email, extra) => environment.authenticatedContext(uid, token(email, extra)).firestore();
const ana = () => as('uid-ana', 'ana@escola.test');
const bia = () => as('uid-bia', 'bia@escola.test');
const stamp = (uid, data, at = 1) => ({ ...data, _by: uid, _at: at });
const student = { id: 'stu-1', fullName: 'Pessoa Fictícia', classCode: '2MIN1' };

before(async () => {
  if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Execute somente com o emulador local.');
  environment = await initializeTestEnvironment({ projectId, firestore: { rules: readFileSync(join(__dirname, '../firestore.rules'), 'utf8') } });
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'staff', 'ana@escola.test'), { email: 'ana@escola.test', name: 'Ana', active: true });
    await setDoc(doc(db, 'staff', 'bia@escola.test'), { email: 'bia@escola.test', name: 'Bia', active: true });
    await setDoc(doc(db, 'staff', 'saiu@escola.test'), { email: 'saiu@escola.test', name: 'Saiu', active: false });
    // Conta pessoal cadastrada no console (como a primeira pessoa) e uma colega também pessoal.
    await setDoc(doc(db, 'staff', 'pessoal@gmail.com'), { email: 'pessoal@gmail.com', name: 'Pessoal', active: true });
    await setDoc(doc(db, 'staff', 'colega@gmail.com'), { email: 'colega@gmail.com', name: 'Colega', active: true });
    await setDoc(doc(db, 'students', 'stu-1'), stamp('seed', student));
    await setDoc(doc(db, 'meta', 'dataset'), stamp('seed', { format: 'mentoria360-shared-v1' }, 0));
    await setDoc(doc(db, 'audit_logs', 'log-1'), stamp('seed', { id: 'log-1', actorUid: 'seed' }));
  });
});
after(async () => { if (environment) await environment.cleanup(); });

test('sem login não lê nada', () => assertFails(getDoc(doc(environment.unauthenticatedContext().firestore(), 'students', 'stu-1'))));
test('coordenação lê e lista a base', async () => {
  await assertSucceeds(getDoc(doc(ana(), 'students', 'stu-1')));
  await assertSucceeds(getDocs(collection(ana(), 'students')));
  await assertSucceeds(getDocs(query(collection(ana(), 'audit_logs'), orderBy('_at', 'desc'), limit(200))));
});
test('exportação integral só por membros ativos: inclui auditoria, staff e pacotes',async()=>{
  for(const group of ['students','staff','packs','meta','audit_logs','pei_records']){
    await assertSucceeds(getDocs(collection(ana(),group)));
    await assertFails(getDocs(collection(as('uid-x','curioso@escola.test'),group)));
    await assertFails(getDocs(collection(as('uid-s','saiu@escola.test'),group)));
    await assertFails(getDocs(collection(environment.unauthenticatedContext().firestore(),group)));
  }
});
test('coordenação grava e apaga estudante com carimbo de autoria', async () => {
  await assertSucceeds(setDoc(doc(ana(), 'students', 'stu-2'), stamp('uid-ana', { ...student, id: 'stu-2' })));
  await assertSucceeds(updateDoc(doc(bia(), 'students', 'stu-2'), { fullName: 'Outra Pessoa', _by: 'uid-bia', _at: 1 }));
  await assertSucceeds(deleteDoc(doc(bia(), 'students', 'stu-2')));
});
test('gravação sem carimbo ou em nome de outra pessoa é recusada', async () => {
  await assertFails(setDoc(doc(ana(), 'students', 'stu-3'), { ...student, id: 'stu-3' }));
  await assertFails(setDoc(doc(ana(), 'students', 'stu-3'), stamp('uid-bia', { ...student, id: 'stu-3' })));
  await assertFails(setDoc(doc(ana(), 'students', 'stu-3'), { ...student, id: 'stu-3', _by: 'uid-ana', _at: 1.5 }));
});
test('documento com campos demais é recusado', () => assertFails(setDoc(doc(ana(), 'students', 'stu-big'),
  stamp('uid-ana', Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['f' + i, i]))))));
test('conta do mesmo domínio fora da lista não lê', () => assertFails(getDoc(doc(as('uid-x', 'curioso@escola.test'), 'students', 'stu-1'))));
test('conta desativada não lê', () => assertFails(getDoc(doc(as('uid-s', 'saiu@escola.test'), 'students', 'stu-1'))));
test('e-mail não verificado é recusado', () => assertFails(getDoc(doc(as('uid-ana', 'ana@escola.test', { email_verified: false }), 'students', 'stu-1'))));
test('login sem Google é recusado', () => assertFails(getDoc(doc(as('uid-ana', 'ana@escola.test', { firebase: { sign_in_provider: 'password' } }), 'students', 'stu-1'))));
test('coleção fora da lista é recusada', () => assertFails(setDoc(doc(ana(), 'outra_coisa', 'x'), stamp('uid-ana', { a: 1 }))));
test('marcador da base não pode ser apagado', () => assertFails(deleteDoc(doc(ana(), 'meta', 'dataset'))));
test('auditoria: cria em nome próprio, não altera nem apaga', async () => {
  await assertSucceeds(setDoc(doc(ana(), 'audit_logs', 'log-2'), stamp('uid-ana', { id: 'log-2', actorUid: 'uid-ana' })));
  await assertFails(setDoc(doc(ana(), 'audit_logs', 'log-3'), stamp('uid-ana', { id: 'log-3', actorUid: 'uid-bia' })));
  await assertFails(updateDoc(doc(ana(), 'audit_logs', 'log-1'), { actorUid: 'uid-ana', _by: 'uid-ana', _at: 1 }));
  await assertFails(deleteDoc(doc(ana(), 'audit_logs', 'log-1')));
});
test('cada pessoa confere a própria entrada de acesso, e só ela', async () => {
  await assertSucceeds(getDoc(doc(as('uid-x', 'curioso@escola.test'), 'staff', 'curioso@escola.test')));
  await assertFails(getDoc(doc(as('uid-x', 'curioso@escola.test'), 'staff', 'ana@escola.test')));
  await assertFails(getDocs(collection(as('uid-x', 'curioso@escola.test'), 'staff')));
});
const access = (uid, email, active = true, extra = {}) => ({ email, name: 'Colega', active, _by: uid, ...extra });
test('coordenação libera colega do mesmo domínio', () => assertSucceeds(setDoc(doc(ana(), 'staff', 'nova@escola.test'), access('uid-ana', 'nova@escola.test'))));
test('não libera outro domínio, maiúsculas, campos extras nem em nome de outra pessoa', async () => {
  await assertFails(setDoc(doc(ana(), 'staff', 'fora@outra.test'), access('uid-ana', 'fora@outra.test')));
  await assertFails(setDoc(doc(ana(), 'staff', 'Nova2@escola.test'), access('uid-ana', 'Nova2@escola.test')));
  await assertFails(setDoc(doc(ana(), 'staff', 'nova3@escola.test'), access('uid-ana', 'nova3@escola.test', true, { role: 'admin' })));
  await assertFails(setDoc(doc(ana(), 'staff', 'nova4@escola.test'), access('uid-bia', 'nova4@escola.test')));
});
test('quem não está na lista não se libera sozinho', () => assertFails(setDoc(doc(as('uid-x', 'curioso@escola.test'), 'staff', 'curioso@escola.test'), access('uid-x', 'curioso@escola.test'))));
test('ninguém retira o próprio acesso; retira o de colega', async () => {
  await assertFails(setDoc(doc(ana(), 'staff', 'ana@escola.test'), access('uid-ana', 'ana@escola.test', false)));
  await assertSucceeds(setDoc(doc(ana(), 'staff', 'bia@escola.test'), access('uid-ana', 'bia@escola.test', false)));
  await assertFails(getDoc(doc(bia(), 'students', 'stu-1')));
  await assertFails(deleteDoc(doc(ana(), 'staff', 'saiu@escola.test')));
});

test('conta pessoal não libera outra conta pessoal; só renomeia ou desativa quem já tinha acesso', async () => {
  const pessoal = () => as('uid-p', 'pessoal@gmail.com');
  await assertFails(setDoc(doc(pessoal(), 'staff', 'qualquer@gmail.com'), access('uid-p', 'qualquer@gmail.com')));
  await assertSucceeds(setDoc(doc(pessoal(), 'staff', 'pessoal@gmail.com'), { ...access('uid-p', 'pessoal@gmail.com'), name: 'Nome corrigido' }));
  await assertSucceeds(setDoc(doc(pessoal(), 'staff', 'colega@gmail.com'), access('uid-p', 'colega@gmail.com', false)));
  await assertFails(setDoc(doc(pessoal(), 'staff', 'colega@gmail.com'), access('uid-p', 'colega@gmail.com', true)));
  // Conta da escola segue liberando colegas da escola.
  await assertSucceeds(setDoc(doc(ana(), 'staff', 'nova5@escola.test'), access('uid-ana', 'nova5@escola.test')));
});
