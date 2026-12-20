import { privateLinkMode } from './privateLink';
import { sharedConfigured } from './sharedConfig';
import {
  canViewTimelineRecord, TIMELINE_CATEGORY_LABELS, MILESTONE_TYPE_LABELS,
  MILESTONE_STATUS_LABELS, SUPPORT_STATUS_LABELS,
} from './pedagogicalLogic';
import { documentSnapshot, snapshotStatus } from './documentSnapshots';
import { formatSchoolDate, getTodayIso } from './schoolDate';
import type { HubDataset, StaffRole, Student, TimelineRecord } from '../types/pedagogical';

export type ReportAudience = 'family' | 'staff' | 'source';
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

export function canUseSourceReport(role:StaffRole,dataset:HubDataset,hostname:string){
  return role==='coordenacao' && dataset.sourceMode==='local'
    && dataset.sourceInfo?.sourcePolicy==='separated-v1'
    && (privateLinkMode||sharedConfigured||hostname==='127.0.0.1'||hostname==='localhost'||hostname==='[::1]');
}

function sourceLink(value:string) {
  if(/^mailto:[^\s?]+$/i.test(value)) return value;
  try {
    const link=new URL(value);
    if(link.origin==='https://docs.google.com' && !link.username && !link.password
      && /^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+(?:\/[^?#]*)?$/.test(link.pathname)){
      link.search='';link.hash='';return link.toString();
    }
  } catch { /* No external lookup. */ }
  return '';
}

export function reviewableReportRecords(dataset: HubDataset, studentId: string, role: StaffRole) {
  if (!canUseStudentReports(role)) return [];
  return dataset.timelineRecords.filter(row => row.studentId===studentId && row.visibilityLevel==='geral'
    && row.category!=='incident' && !row.reviewedSourceLinkId && canViewTimelineRecord(row,role));
}

export function buildMeetingReport({dataset,student,role,audience,period,approvedFamilyIds = [],today = getTodayIso(),hostname = ''}:{
  dataset:HubDataset; student:Student; role:StaffRole; audience:ReportAudience; period:ReportPeriod; approvedFamilyIds?:string[]; today?:string; hostname?:string;
}): MeetingReport {
  if (!canUseStudentReports(role) || (audience==='staff' && !canUseStaffReport(role))
      || (audience==='source' && !canUseSourceReport(role,dataset,hostname))) {
    throw new Error('Relatório indisponível neste perfil.');
  }
  const authorizedStudent=dataset.students.find(s=>s.id===student.id);
  if(!authorizedStudent) throw new Error('Estudante indisponível.');
  student=authorizedStudent;
  if (period.from && period.to && period.from>period.to) throw new Error('Período inválido.');
  const source=audience==='source';
  const staff=audience!=='family';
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
  // Only explicit project columns from this student's assigned rows. Do not infer status or dates.
  // Headers are compared without accents, case or spaces: the spreadsheets write Extended Essay as "E E".
  const projectLabels = new Set(['extendedessay','ee','monografia','personalproject','projetopessoal','cas','projeto','projetos','projetoacademico']);
  const projectNames: Record<string,string> = {ee:'Extended Essay',extendedessay:'Extended Essay',personalproject:'Personal Project',cas:'CAS'};
  const headerKey = (label:string) => label.normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/\s+/g,'').toLowerCase();
  const sourceProjects = audience==='staff' && dataset.sourceMode==='local'
    ? [...new Map((dataset.sourceRows??[]).filter(row=>row.studentId===student.id)
      .flatMap(row=>row.fields)
      .filter(field=>projectLabels.has(headerKey(field.label))
        && !field.link && field.value.trim() && !/^(?:[-–—]+|n\/?a|não informado)$/i.test(field.value.trim()))
      .map(field=>[headerKey(field.label)+'\n'+field.value.trim(),{label:(projectNames[headerKey(field.label)]??field.label.trim())+' · planilha de origem',
        detail:field.value.trim()+'\nNão convertido em projeto ativo; situação e prazos não confirmados.'}])).values()]
    : [];
  const author = (r: TimelineRecord) => staff
    ? [r.followUpOwner&&'Responsável: '+r.followUpOwner,r.authorName&&'Registro: '+r.authorName].filter(Boolean).map(s=>' · '+s).join('')
    : '';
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
    { title:'Projetos e próximos marcos', empty:sourceProjects.length?'Nenhum projeto cadastrado no acompanhamento. Consulte a seção de origem abaixo.':'Nenhum projeto registrado.', rows:projects.map(m=>({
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
      detail:`Data do relato: ${date(r.occurredAt)}\n${r.actionItems?.trim()||'Ação não informada'}\nPrazo: ${date(r.followUpDate)}${author(r)}`,
    }))},
    { title:'Histórico no período', empty:staff?'Nenhum registro pedagógico elegível no período.':'Nenhum registro selecionado para esta pauta.', rows:chronological.map(r=>({
      label:`Data do relato: ${date(r.occurredAt)} · ${TIMELINE_CATEGORY_LABELS[r.category]}${author(r)}`,
      detail:r.summary + (staff&&r.reviewedSourceLinkId?'\nResumo revisado de documento de origem.':'') + (r.actionItems?.trim()?`\nCombinado: ${r.actionItems}\nSituação: ${statuses[r.followUpStatus]} · Prazo: ${date(r.followUpDate)}`:''),
    }))},
    { title:'Para registrar durante a reunião', rows:[
      {label:'Motivo e participantes',detail:'____________________________________________________________'},
      {label:'Decisões e ações acordadas',detail:'____________________________________________________________'},
      {label:'Responsável, prazo e data de retorno',detail:'____________________________________________________________'},
    ]},
  ];

  if(sourceProjects.length)sections.splice(2,0,{title:'Projetos informados na planilha',rows:sourceProjects});
  if(staff && dataset.sourceMode==='local'){
    const references=dataset.legacyLinks.filter(link=>link.studentId===student.id);
    if(references.length)sections.splice(sections.length-1,0,{title:'Documentos vinculados · conferência',rows:references.map(link=>{
      const snapshot=documentSnapshot(dataset,link);
      return {label:link.category,detail:snapshotStatus(snapshot)+(snapshot?.checkedAt?' · Consulta: '+date(snapshot.checkedAt):'')};
    })});
    if(source){
      const readable=references.flatMap(link=>{
        const snapshot=documentSnapshot(dataset,link);
        if(snapshot?.status!=='read')return [];
        return [{label:link.category+' · '+snapshot.title,detail:[
          snapshot.identity==='row_only'?'Associação pela linha da planilha; conferir identidade.':'Nome localizado no título; conferir conteúdo.',
          'Datas citadas no documento: '+(snapshot.dateMentions.join(' · ')||'Não identificadas'),
          'As datas citadas não equivalem necessariamente à data de um relato.',
          snapshot.hasContent?snapshot.text:'Modelo sem relato identificado.\n'+snapshot.text,
        ].join('\n')}];
      });
      if(readable.length)sections.splice(sections.length-1,0,{title:'Transcrições integrais dos documentos · não revisadas',rows:readable});
    }
  }
  if(source){
    const rows=(dataset.sourceRows??[]).filter(row=>row.studentId===student.id);
    const origin:ReportSection = {
      title:'Origem integral · campos vinculados',
      empty:'Nenhum campo de planilha vinculado a este estudante.',
      rows:[
        {label:'Como ler este anexo',detail:'Os valores são transcritos da origem. Os vínculos são referências da planilha. As transcrições disponíveis são exibidas separadamente; a leitura não comprova titularidade nem acesso futuro. Datas ausentes nos campos da planilha não foram inferidas. Campos não atribuídos ou em revisão ficam separados deste relatório.'},
        ...rows.flatMap(row=>row.fields.map(field=>({label:`${field.label} · ${row.sheet} · ${field.cell}`,
          detail:[field.value||'Sem valor textual',sourceLink(field.link)&&'Vínculo: '+sourceLink(field.link),
            field.comment?.text&&'Comentário de origem: '+field.comment.text,
            field.comment?.author&&'Autor do comentário: '+field.comment.author].filter(Boolean).join('\n')}))),
      ],
    };
    sections.splice(sections.length-1,0,origin);
  }
  return {
    name:student.fullName, title:source?'Relatório integral de origem escolar':staff?'Relatório pedagógico de reunião':'Pauta individual para família',
    subtitle:`${displayClass(student.classCode)} · ${student.programStage} · Ano letivo ${student.academicYear}`+
      (staff&&student.status==='transferido'?' · Transferido':''),
    mode:(dataset.sourceMode==='local'?'Confidencial':'DEMONSTRAÇÃO · DADOS FICTÍCIOS')+(source?' · Origem integral · circulação restrita':staff?' · Uso interno':' · Revisar antes de entregar'),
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
