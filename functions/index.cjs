const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { staff, classAllowed, timelineAllowed } = require('./policy.cjs');

initializeApp();
const db = getFirestore(process.env.FIRESTORE_DATABASE_ID || '(default)');
const fields = (data, names) => Object.fromEntries(names.split(' ').filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]));
const safeId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
const deny = () => { throw new HttpsError('permission-denied', 'Acesso institucional não autorizado.'); };
const maxRows = 1000;
const empty = () => ({
  classes: [], students: [], milestones: [], supportPlans: [], peiRecords: {}, timelineRecords: [],
  alerts: [], legacyLinks: [], auditLogs: [], etlAnomalies: [],
});
async function collect(name, access) {
  if (!access.classes.length && access.role !== 'coordenacao') return [];
  const col = db.collection(name);
  const query = access.role === 'coordenacao' ? col : col.where('classCode', 'in', access.classes);
  const result = await query.limit(maxRows + 1).get();
  if (result.size > maxRows) throw new HttpsError('resource-exhausted', 'Limite institucional excedido; solicite paginação.');
  return result.docs.map(d => ({ ...d.data(), id: d.id })).filter(d => classAllowed(access, d.classCode));
}
async function audit(identity, access, action, type, target, count) {
  await db.collection('audit_logs').add({
    actorUid: identity.uid, actorName: 'Equipe institucional', actorRole: access.role,
    action, targetType: type, targetId: target, details: 'Registros retornados: ' + count,
    createdAt: FieldValue.serverTimestamp(),
  });
}
const currentRoster = rows => {
  const studentsById = new Map(rows.map(s => [s.id, s]));
  return d => studentsById.get(d.studentId)?.classCode === d.classCode;
};
const timelineRow = d => fields(d, 'id studentId classCode authorUid authorName category occurredAt summary actionItems followUpDate followUpStatus visibilityLevel');
exports.readInstitutional = onCall({ region: 'us-central1', maxInstances: 4, timeoutSeconds: 30 }, async request => {
  const identity = request.auth;
  if (!identity) throw new HttpsError('unauthenticated', 'Faça login institucional.');
  const [p, org] = await Promise.all([db.doc('staff_profiles/' + identity.uid).get(), db.doc('institution/policy').get()]);
  const access = staff(identity, p.data(), org.data());
  if (!access) return deny();
  const { action, studentId } = request.data ?? {};
  if (action === 'session') return { role: access.role };

  if (action === 'pei') {
    if (access.role !== 'coordenacao' || !safeId(studentId)) return deny();
    const record = (await db.doc('pei_records/' + studentId).get()).data();
    await audit(identity, access, 'pei.read', 'pei_records', studentId, record ? 1 : 0);
    return record ? { ...fields(record, 'studentId peiSummary accommodations'), lastReviewDate: record.updatedAt?.toDate().toISOString().slice(0, 10) || '' } : null;
  }
  if (action === 'dietary-export') {
    if (!['coordenacao', 'apoio_eventos'].includes(access.role)) return deny();
    const [alerts, roster] = await Promise.all([collect('dietary_alerts', access), collect('students', access)]);
    const rows = alerts.filter(currentRoster(roster)).map(d => ({
      ...fields(d, 'id studentId studentName classCode alertType description severity'), visibilityLevel: 'restrito_coordenacao',
    }));
    await audit(identity, access, 'dietary.export', 'dietary_alerts', 'scope', rows.length);
    return rows;
  }
  if (action === 'council-export') {
    if (!['coordenacao', 'mentor'].includes(access.role)) return deny();
    const [records, roster] = await Promise.all([collect('timeline_records', access), collect('students', access)]);
    const attached = currentRoster(roster);
    const rows = records.filter(d => attached(d) && d.category === 'class_council' && timelineAllowed(access, d)).map(timelineRow);
    await audit(identity, access, 'council.export', 'timeline_records', 'scope', rows.length);
    return rows;
  }
  if (action !== 'dataset') throw new HttpsError('invalid-argument', 'Operação inválida.');
  if (access.role === 'apoio_eventos') return empty();
  const [students, milestones, supportPlans, timeline] = await Promise.all([
    collect('students', access), collect('academic_milestones', access), collect('support_plans', access), collect('timeline_records', access),
  ]);
  const attached = currentRoster(students);
  const timelineRecords = timeline.filter(d => attached(d) && timelineAllowed(access, d)).map(timelineRow);
  await audit(identity, access, 'timeline.read', 'timeline_records', 'scope', timelineRecords.length);
  const classes = [...new Set(students.map(s => s.classCode))].map(code => ({
    id: code, code, label: code === 'SEM_TURMA' ? 'Sem turma' : code,
    programStage: code === '1MIN1' ? 'MYP' : 'DP', leadMentor: '',
    studentCount: students.filter(s => s.classCode === code).length, legacyDocsCount: 0,
  }));
  return {
    ...empty(), classes, timelineRecords,
    students: students.map(d => ({
      ...fields(d, 'id raCode fullName institutionalEmail classCode programStage academicYear status areasOfInterest clubs olympiads councilAlert'),
      hasPei: false, hasDietaryAlert: false, hasCareAlert: false, councilSummary: '', hasMailtoInSource: false,
    })),
    milestones: milestones.filter(attached).map(d => fields(d, 'id studentId classCode type subjectArea titleOrTopic supervisorName stageStatus nextDeadline notes')),
    supportPlans: supportPlans.filter(attached).map(d => ({ ...fields(d, 'id studentId classCode subject status'), hasPei: false, attendanceRate: 0, attendanceRecorded: false })),
  };
});

const { registrationHandler } = require('./student-registration.cjs');
exports.registerInstitutionalStudents = onCall(
  { region: 'us-central1', maxInstances: 4, timeoutSeconds: 30 },
  registrationHandler(db,HttpsError,()=>FieldValue.serverTimestamp())
);
