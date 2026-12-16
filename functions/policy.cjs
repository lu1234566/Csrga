const ROLES = ['coordenacao', 'mentor', 'professor', 'apoio_eventos'];
const CLASSES = ['1MIN1', '2MIN1', '2MIN2', '3MIN1', 'SEM_TURMA'];
function staff(identity, profile, policy) {
  const token = identity?.token;
  const email = typeof token?.email === 'string' ? token.email.split('@') : [];
  const configuredDomains = Object.hasOwn(policy ?? {}, 'domains') ? policy.domains : (policy?.domain ? [policy.domain] : []);
  const domainIsAllowed = Array.isArray(configuredDomains) && configuredDomains.length > 0 && Boolean(email[1]) &&
    (configuredDomains.includes(email[1]) || token?.email === policy?.personalEmail);
  if (!identity?.uid || token?.email_verified !== true || token.firebase?.sign_in_provider !== 'google.com'
    || email.length !== 2 || !email[0] || !domainIsAllowed
    || profile?.active !== true || token.email !== profile.email || !ROLES.includes(profile.role)) return null;
  return { role: profile.role, classes: Array.isArray(profile.classCodes) ? CLASSES.filter(c => profile.classCodes.includes(c)) : [] };
}
const classAllowed = (access, code) => CLASSES.includes(code) && (access.role === ROLES[0] || access.classes.includes(code));
function timelineAllowed(access, record) {
  if (!classAllowed(access, record.classCode) || access.role === 'apoio_eventos') return false;
  return access.role === 'coordenacao' ||
    (record.category !== 'incident' && (record.visibilityLevel === 'geral' ||
      (access.role === 'mentor' && record.visibilityLevel === 'mentoria')));
}
module.exports = { staff, classAllowed, timelineAllowed };
