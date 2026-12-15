import type { ClassCode, HubDataset } from '../types/pedagogical';

export type ClassScope = ClassCode | 'ALL';
// A navigation filter, not an authorization boundary. The server and role checks remain authoritative.
export function scopeDataset(dataset: HubDataset, code: ClassScope): HubDataset {
  if (code === 'ALL') return dataset;
  const students = dataset.students.filter(s => s.classCode === code);
  const ids = new Set(students.map(s=>s.id));
  const related = <T extends {studentId:string}>(rows:T[]) => rows.filter(row=>ids.has(row.studentId));
  return {
    ...dataset, students,
    classes: dataset.classes.filter(c=>c.code===code),
    milestones: related(dataset.milestones),
    supportPlans: related(dataset.supportPlans),
    timelineRecords: related(dataset.timelineRecords),
    alerts: related(dataset.alerts),
    legacyLinks: related(dataset.legacyLinks),
    documentSnapshots: dataset.documentSnapshots ? related(dataset.documentSnapshots) : undefined,
    peiRecords: Object.fromEntries(Object.entries(dataset.peiRecords).filter(([id])=>ids.has(id))),
    sourceRows: dataset.sourceRows?.filter(row=>row.studentId && ids.has(row.studentId)),
    sourceResources: undefined,
    sourceInfo: undefined,
    auditLogs: [],
    etlAnomalies: [],
  };
}
