import type { HubDataset, StaffRole, Student, TimelineRecord } from '../types/pedagogical';
import { canViewTimelineRecord } from './pedagogicalLogic';
import { getTodayIso, schoolDateOffset } from './schoolDate';

export type DueBucket = 'late' | 'today' | 'week' | 'later' | 'undated';
export type FollowUpRow = { student:Student; record:TimelineRecord; bucket:DueBucket; owner:string; ownerId:string; due:string };
export const NO_OWNER = '@unassigned';
export const ALL_OWNERS = '@all';
export const ALL_DATES = 'all';
export const dueLabels:Record<DueBucket,string> = {
  late:'Vencidos', today:'Para hoje', week:'Próximos 7 dias', later:'Mais adiante', undated:'Sem prazo',
};

// Neither dashboard exposes incidents or coordination-restricted notes even to coordination.
export function notebookRecords(dataset: HubDataset, role: StaffRole) {
  const active = new Set(dataset.students.filter(s=>s.status==='ativo').map(s=>s.id));
  return dataset.timelineRecords.filter(r=>active.has(r.studentId) && r.category!=='incident'
    && r.visibilityLevel!=='restrito_coordenacao' && canViewTimelineRecord(r,role));
}

export const cleanOwner = (name:string)=>name.normalize('NFC').trim().replace(/\s+/g,' ');
/** Chave estável de responsável: o mesmo nome com espaços ou maiúsculas diferentes cai no mesmo filtro. */
export const ownerKey = (name:string)=>{ const owner=cleanOwner(name); return owner?'owner:'+owner.toLocaleLowerCase('pt-BR'):NO_OWNER; };

function classify(due:string,today:string,horizon:string):DueBucket {
  if(!due) return 'undated';
  if(due<today) return 'late';
  if(due===today) return 'today';
  return due<=horizon?'week':'later';
}
function dateOnly(value:string) {
  const candidate=value.slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(candidate))return '';
  const parsed=new Date(candidate+'T12:00:00Z');
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===candidate?candidate:'';
}

export function makeFollowUpRows(dataset:HubDataset, role:StaffRole, now=new Date()):FollowUpRow[] {
  const today=getTodayIso(now), horizon=schoolDateOffset(7,now);
  const students=new Map(dataset.students.map(s=>[s.id,s]));
  return notebookRecords(dataset,role).flatMap(record=>{
    if(record.followUpStatus==='resolvido')return [];
    const due=dateOnly(record.followUpDate??'');
    if(!due&&!(record.actionItems??'').trim())return [];
    const owner=cleanOwner(record.followUpOwner??'');
    return [{student:students.get(record.studentId)!,record,due, bucket:classify(due,today,horizon),
      owner,ownerId:ownerKey(owner)}];
  }).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')
    || a.student.fullName.localeCompare(b.student.fullName,'pt-BR')
    || a.record.id.localeCompare(b.record.id));
}

const searchKey = (s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();

export function filterFollowUpRows(rows:FollowUpRow[], ownerId:string, query:string) {
  const needle=searchKey(query);
  return rows.filter(r=>(ownerId===ALL_OWNERS||r.ownerId===ownerId)
    && (!needle||searchKey(r.student.fullName).includes(needle)||searchKey(r.student.classCode).includes(needle)
      || (r.student.classCode==='SEM_TURMA'&&'sem turma'.includes(needle))));
}

export function countFollowUps(rows:FollowUpRow[]) {
  const counts:Record<DueBucket,number>={late:0,today:0,week:0,later:0,undated:0};
  for(const row of rows)counts[row.bucket]++;
  return counts;
}
