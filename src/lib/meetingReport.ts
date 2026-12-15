import {
  canViewTimelineRecord, TIMELINE_CATEGORY_LABELS, MILESTONE_TYPE_LABELS,
  MILESTONE_STATUS_LABELS, SUPPORT_STATUS_LABELS,
} from './pedagogicalLogic';
import { formatSchoolDate, getTodayIso } from './schoolDate';
import type { HubDataset, StaffRole, Student, TimelineRecord } from '../types/pedagogical';

export type ReportAudience = 'family' | 'staff';
export type ReportPeriod = { from: string; to: string };
export type ReportSection = { title: string; rows: { label: string; detail?: string }[]; empty?: string };
export interface MeetingReport {
  name: string; subtitle: string; mode: string; title: string; issued: string;
  period: string; sections: ReportSection[];
}

const date = (value?: string) => value && /^\d{4}-\d{2}-\d{2}/.test(value) ? formatSchoolDate(value.slice(0,10)) : 'Não informado';
const statuses = { aberto:'Em aberto', em_progresso:'Em andamento', resolvido:'Concluído' };
const displayClass = (classCode: string) => classCode === 'SEM_TURMA' ? 'Sem turma' : classCode;
const list = (values: string[]) => values.length ? values.join(' · ') : 'Não informado';
const within = (d: string, p: ReportPeriod) => Boolean(d) && (!p.from || d.slice(0,10)>=p.from) && (!p.to || d.slice(0,10)<=p.to);
export const canUseStudentReports = (role: StaffRole) => role !== 'apoio_eventos';
export const canUseStaffReport = (role: StaffRole) => role === 'coordenacao';

export function reviewableReportRecords(dataset: HubDataset, studentId: string, role: StaffRole) {
  if (!canUseStudentReports(role)) return [];
  return dataset.timelineRecords.filter(row => row.studentId===studentId && row.visibilityLevel==='geral'
    && row.category!=='incident' && canViewTimelineRecord(row,role));
}

export function buildMeetingReport({dataset,student,role,audience,period,approvedFamilyIds = [],today = getTodayIso()}:{
  dataset:HubDataset; student:Student; role:StaffRole; audience:ReportAudience; period:ReportPeriod; approvedFamilyIds?:string[]; today?:string;
}): MeetingReport {
  if (!canUseStudentReports(role) || (audience==='staff' && !canUseStaffReport(role))) {
    throw new Error('Relatório indisponível neste perfil.');
  }
  const authorizedStudent=dataset.students.find(s=>s.id===student.id);
  if(!authorizedStudent) throw new Error('Estudante indisponível.');
  student=authorizedStudent;
  if (period.from && period.to && period.from>period.to) throw new Error('Período inválido.');
  const staff=audience==='staff';
  const approved = new Set(approvedFamilyIds);
  const allowed = staff
    ? dataset.timelineRecords.filter(r=>r.studentId===student.id && r.category!=='incident'
      && r.visibilityLevel!=='restrito_coordenacao' && canViewTimelineRecord(r,role))
    : reviewableReportRecords(dataset,student.id,role).filter(r=>approved.has(r.id));
  const chronological = allowed.filter(r=>within(r.occurredAt,period)).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  const open = allowed.filter(r=>r.followUpStatus!=='resolvido' && (r.followUpDate || r.actionItems?.trim()))
    .sort((a,b)=>(a.followUpDate||'9999').localeCompare(b.followUpDate||'9999'));
  const projects=dataset.milestones.filter(m=>m.studentId===student.id);
  const supports=dataset.supportPlans.filter(s=>s.studentId===student.id);
  const author = (r: TimelineRecord) => staff && r.authorName ? ' · Registro: '+r.authorName : '';
  const dueState = (r: TimelineRecord) => !r.followUpDate ? 'Sem prazo'
    : r.followUpDate.slice(0,10)<today ? 'Prazo vencido' : r.followUpDate.slice(0,10)===today ? 'Para hoje' : 'Agendado';
  const sections: ReportSection[] = [
    { title:'Panorama da reunião', rows:[
      {label:'Interesses',detail:list(student.areasOfInterest)},
      {label:'Clubes e atividades',detail:list(student.clubs)},
      {label:'Olimpíadas',detail:list(student.olympiads)},
      ...(staff ? [
        {label:'Matrícula',detail:student.raCode || 'Não informada'},
        {label:'Mentoria da turma',detail:dataset.classes.find(c=>c.code===student.classCode)?.leadMentor || 'Não informada'},
        {label:'Conselho de classe',detail:student.councilAlert ? 'Acompanhamento indicado' : 'Sem sinalização registrada'},
      ] : []),
    ]},
    { title:'Projetos e próximos marcos', empty:'Nenhum projeto registrado.', rows:projects.map(m=>({
      label:`${MILESTONE_TYPE_LABELS[m.type]} · ${MILESTONE_STATUS_LABELS[m.stageStatus]}`,
      detail:[m.titleOrTopic||'Tema não informado',m.subjectArea,m.supervisorName&&'Supervisão: '+m.supervisorName,
        'Próximo prazo: '+date(m.nextDeadline)].filter(Boolean).join(' · '),
    }))},
    { title:'Apoios acadêmicos e frequência', empty:'Nenhum apoio registrado.', rows:supports.map(s=>({
      label:`${s.subject||'Disciplina não informada'} · ${SUPPORT_STATUS_LABELS[s.status]}`,
      detail:s.attendanceRecorded===true ? `Frequência registrada: ${s.attendanceRate}% das sessões.` : 'Frequência não confirmada por sessões registradas.',
    }))},
    { title:'Encaminhamentos em aberto', empty:staff?'Nenhum encaminhamento aberto elegível.':'Nenhum encaminhamento aberto selecionado para esta pauta.', rows:open.map(r=>({
      label:`${TIMELINE_CATEGORY_LABELS[r.category]} · ${dueState(r)} · ${statuses[r.followUpStatus]}`,
      detail:`${r.actionItems?.trim()||'Ação não informada'}\nPrazo: ${date(r.followUpDate)}${author(r)}`,
    }))},
    { title:'Histórico no período', empty:staff?'Nenhum registro pedagógico elegível no período.':'Nenhum registro selecionado para esta pauta.', rows:chronological.map(r=>({
      label:`${date(r.occurredAt)} · ${TIMELINE_CATEGORY_LABELS[r.category]}${author(r)}`,
      detail:r.summary + (r.actionItems?.trim()?`\nCombinado: ${r.actionItems}\nSituação: ${statuses[r.followUpStatus]} · Prazo: ${date(r.followUpDate)}`:''),
    }))},
    { title:'Para registrar durante a reunião', rows:[
      {label:'Motivo e participantes',detail:'____________________________________________________________'},
      {label:'Decisões e ações acordadas',detail:'____________________________________________________________'},
      {label:'Responsável, prazo e data de retorno',detail:'____________________________________________________________'},
    ]},
  ];

  return {
    name:student.fullName, title:staff?'Relatório pedagógico de reunião':'Pauta individual para família',
    subtitle:`${displayClass(student.classCode)} · ${student.programStage} · Ano letivo ${student.academicYear}`+
      (staff&&student.status==='transferido'?' · Transferido':''),
    mode:(dataset.sourceMode==='local'?'Confidencial':'DEMONSTRAÇÃO · DADOS FICTÍCIOS')+(staff?' · Uso interno':' · Revisar antes de entregar'),
    issued:date(today),
    period:period.from || period.to ? `${period.from ? date(period.from) : 'Início do histórico'} a ${period.to ? date(period.to) : 'fim do histórico'}` : 'Todo o histórico disponível',
    sections,
  };
}

export type ReportBatch = { scope:'class'; classCode:Student['classCode'] } | { scope:'selected'; studentIds:string[] };

export function selectBatchStudents(students: Student[], batch: ReportBatch) {
  const ids = new Set(batch.scope==='selected'?batch.studentIds:[]);
  return students.filter(s=>batch.scope==='class' ? s.classCode===batch.classCode && s.status==='ativo' : ids.has(s.id))
    .sort((a,b)=>a.classCode.localeCompare(b.classCode)||a.fullName.localeCompare(b.fullName,'pt-BR')||a.id.localeCompare(b.id));
}
