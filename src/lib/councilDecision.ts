import type { WorkspaceEntry } from '../components/WorkspaceV2';
import type { HubDataset, StaffRole, TimelineRecord } from '../types/pedagogical';
import { canViewTimelineRecord } from './pedagogicalLogic';
import { getTodayIso } from './schoolDate';

export interface CouncilDecisionDraft {
  studentId:string; decision:string; action:string; owner:string; deadline:string; term:string; subject:string;
}

export function makeCouncilEntry(draft:CouncilDecisionDraft, options:{
  id:string; year:number; author:string; now?:Date; existing?:WorkspaceEntry;
}):WorkspaceEntry {
  const {studentId,term}=draft;
  const decision=draft.decision.trim(), action=draft.action.trim(), owner=draft.owner.trim(), subject=draft.subject.trim()||'Geral';
  const deadline=draft.deadline.trim();
  const due=new Date(deadline+'T12:00:00Z');
  if(!studentId||!decision||!action||!owner||!['1','2','3'].includes(term)
    || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || !Number.isFinite(due.getTime()) || due.toISOString().slice(0,10)!==deadline){
    throw new Error('Preencha estudante, decisão, próximo passo, responsável, trimestre e prazo válido.');
  }
  if(decision.length>600||action.length>320||owner.length>100||subject.length>100) throw new Error('Um dos campos excede o tamanho permitido.');
  const now=options.now??new Date();
  const original=options.existing;
  if(original && (original.moduleId!=='council'||original.studentId!==studentId||original.status==='Encerrado'
    ||!original.values.councilActionVersion)) throw new Error('Esta decisão não pode ser editada.');
  return {
    id:original?.id??options.id, moduleId:'council', studentId, year:original?.year??options.year,
    title:decision.slice(0,100),status:original?.status??'Acompanhamento',updatedAt:now.toISOString(),
    values:{...original?.values,term,subject,notes:decision,action,owner,deadline,councilActionVersion:'1',
      recordedBy:original?.values.recordedBy??options.author, decidedOn:original?.values.decidedOn??getTodayIso(now)},
  };
}

export const canSeeManagedCouncilDecision = (role:StaffRole) => role==='coordenacao'||role==='mentor';

export function lessonsForCouncil(dataset:HubDataset, classCode:string, role:StaffRole) {
  return dataset.timelineRecords
    .filter(r=>r.councilDecision && r.classCode===classCode && canViewTimelineRecord(r,role))
    .sort((a,b)=>Number(a.followUpStatus==='resolvido')-Number(b.followUpStatus==='resolvido')
      || (a.followUpDate||'9999').localeCompare(b.followUpDate||'9999') || b.occurredAt.localeCompare(a.occurredAt));
}

export function councilDueLabel(r:TimelineRecord,today=getTodayIso()) {
  return r.followUpStatus==='resolvido'?'Concluída':!r.followUpDate?'Sem prazo':
    r.followUpDate<today?'Prazo vencido':r.followUpDate===today?'Para hoje':'Em aberto';
}
