const assert = require('node:assert/strict');
const { test } = require('node:test');
const { staff, classAllowed, timelineAllowed } = require('./policy.cjs');
const token = { email: 'docente@school.test', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
const identity = { uid: 'fake-id', token };
const profile = { email: token.email, active: true, role: 'professor', classCodes: ['2MIN1', 'unknown'] };
const org = { domain: 'school.test' };
for (const [label, auth, p, policy] of [
  ['anônimo', null, profile, org],
  ['não verificado', { ...identity, token: { ...token, email_verified: false } }, profile, org],
  ['domínio divergente', identity, profile, { domain: 'else.test' }],
  ['domínio ausente', identity, profile, {}],
  ['provedor incorreto', { ...identity, token: { ...token, firebase: { sign_in_provider: 'password' } } }, profile, org],
  ['perfil ausente', identity, null, org],
  ['perfil inativo', identity, { ...profile, active: false }, org],
  ['e-mail divergente', identity, { ...profile, email: 'other@school.test' }, org],
  ['papel inválido', identity, { ...profile, role: 'admin' }, org],
]) test('nega ' + label, () => assert.equal(staff(auth, p, policy), null));
test('professor somente na turma vinculada e sem ocorrência ou restrição', () => {
  const access = staff(identity, profile, org);
  assert.equal(classAllowed(access, '2MIN1'), true);
  assert.equal(classAllowed(access, '2MIN2'), false);
  assert.equal(classAllowed(access, 'unknown'), false);
  const d = { classCode: '2MIN1', category: 'observation', visibilityLevel: 'geral' };
  assert.equal(timelineAllowed(access, d), true);
  assert.equal(timelineAllowed(access, { ...d, visibilityLevel: 'mentoria' }), false);
  assert.equal(timelineAllowed(access, { ...d, category: 'incident' }), false);
});
test('mentor lê somente registros gerais ou de mentoria da turma', () => {
  const access = staff(identity, { ...profile, role: 'mentor' }, org);
  const d = { classCode: '2MIN1', category: 'observation', visibilityLevel: 'mentoria' };
  assert.equal(timelineAllowed(access, d), true);
  assert.equal(timelineAllowed(access, { ...d, classCode: '3MIN1' }), false);
  assert.equal(timelineAllowed(access, { ...d, visibilityLevel: 'restrito_coordenacao' }), false);
});
test('apoio não lê linha do tempo; coordenação lê dentro das turmas conhecidas', () => {
  const d = { classCode: 'SEM_TURMA', category: 'incident', visibilityLevel: 'restrito_coordenacao' };
  assert.equal(timelineAllowed(staff(identity, { ...profile, role: 'apoio_eventos' }, org), d), false);
  assert.equal(timelineAllowed(staff(identity, { ...profile, role: 'coordenacao' }, org), d), true);
});

test('só os dois domínios exatos e um e-mail pessoal exato passam com perfil ativo', () => {
  const policy = { domains: ['school.test', 'group.test'], personalEmail: 'pilot@example.test' };
  const check = (email, active = true, verified = true, config = policy) => staff(
    { ...identity, token: { ...token, email, email_verified: verified } },
    { ...profile, email, active },
    config,
  );
  for (const email of ['staff@school.test', 'staff@group.test', 'pilot@example.test']) {
    assert.equal(check(email)?.role, 'professor');
    assert.equal(check(email, false), null);
    assert.equal(check(email, true, false), null);
  }
  for (const email of ['other@example.test', 'staff@sub.group.test', 'staff@group.test.invalid', '@group.test', 'a@b@group.test']) {
    assert.equal(check(email), null);
  }
  assert.equal(check('pilot@example.test', true, true, { domains: [], personalEmail: 'pilot@example.test' }), null);
});
