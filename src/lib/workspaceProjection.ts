import { canSeeManagedCouncilDecision } from './councilDecision';
import { getTodayIso } from './schoolDate';
import { frequency, permitted, type WorkspaceEntry } from '../components/WorkspaceV2';
import type { ClassCode, HubDataset, StaffRole, MilestoneStatus, SupportStatus, TimelineCategory } from '../types/pedagogical';

const classes = new Set(['1MIN1', '2MIN1', '2MIN2', '3MIN1', 'SEM_TURMA']);
const projects = {pp:'personal_project', cas:'cas', ee:'extended_essay'} as const;
const projected = (id: string) => 'workspace:' + id;

export function workspaceId(id: string): string | undefined {
  return id.startsWith('workspace:') ? id.slice('workspace:'.length) : undefined;
}

export function projectWorkspace(base:HubDataset, entries:WorkspaceEntry[], role: StaffRole):HubDataset {
  const known = new Map(base.students.map(s => [s.id,s]));
  const todayYear=Number(getTodayIso().slice(0,4));
  const enrollmentCandidates=entries.filter(e=>e.moduleId==='enrollment'
    && known.has(e.studentId) && e.year>=known.get(e.studentId)!.academicYear
    && e.year<=todayYear && classes.has(e.values.classCode))
    .sort((a,b)=>a.year-b.year || a.updatedAt.localeCompare(b.updatedAt));
  const enrollments = new Map(enrollmentCandidates.map(e => [e.studentId,e]));
  const current = entries.filter(e => known.has(e.studentId) &&
    e.year === (enrollments.get(e.studentId)?.year ?? known.get(e.studentId)?.academicYear));
  const councils = new Map(current.filter(e => e.moduleId === 'council' && e.status === 'Acompanhamento' && e.values.councilActionVersion!=='1').map(e => [e.studentId,e]));
  const students = base.students.map(s => {
    const enrollment = enrollments.get(s.id);
    return {...s, ...(enrollment ? {
      classCode: enrollment.values.classCode as ClassCode,
      academicYear:enrollment.year,
      programStage: enrollment.values.classCode === 'SEM_TURMA' ? s.programStage : enrollment.values.classCode === '1MIN1' ? 'MYP' as const : 'DP' as const,
      status: enrollment.status === 'Ativo' ? 'ativo' as const : 'transferido' as const,
    } : {}), ...(permitted('council',role) && councils.has(s.id) ? {councilAlert:true, councilSummary: 'Conselho em acompanhamento. Consulte a Gestão V2.'} : {})};
  });
  const byId = new Map(students.map(s => [s.id,s]));
  const reclassify = <T extends {studentId:string; classCode:ClassCode}>(items:T[]) =>
    items.map(x => ({...x,classCode:byId.get(x.studentId)?.classCode??x.classCode}));
  const milestoneKey = (studentId:string, type:string) => `${studentId}|${type}`;
  const supportKey = (studentId:string, subject:string) => `${studentId}|${subject.trim().toLocaleLowerCase('pt-BR')}`;
  const projectedMilestones = new Set(current.filter(e=>projects[e.moduleId as keyof typeof projects]&&permitted(e.moduleId,role)).map(e=>milestoneKey(e.studentId,projects[e.moduleId as keyof typeof projects])));
  const projectedSupport = new Set(current.filter(e=>e.moduleId==='support'&&permitted(e.moduleId,role)).map(e=>supportKey(e.studentId,e.values.subject??'')));
  const milestones = reclassify(base.milestones).filter(e=>!projectedMilestones.has(milestoneKey(e.studentId,e.type)));
  const supportPlans = reclassify(base.supportPlans).filter(e=>!projectedSupport.has(supportKey(e.studentId,e.subject)));
  const timelineRecords = reclassify(base.timelineRecords);
  for (const e of current) {
    if (!permitted(e.moduleId,role)) continue;
    const s = byId.get(e.studentId)!;
    const type = projects[e.moduleId as keyof typeof projects];
    if (type) {
      const status: MilestoneStatus = e.status === 'Concluído' ? 'concluido' : e.status === 'Em atenção' ? 'atencao' : ['Não iniciado','Definição'].includes(e.status) ? 'nao_iniciado' : e.status === 'Tema' ? 'tema_definido' : 'em_andamento';
      milestones.push({id:projected(e.id),studentId:s.id,classCode:s.classCode,type,stageStatus:status,subjectArea:e.values.subject||e.values.strand||'',titleOrTopic:e.title,supervisorName:e.values.supervisor||'',nextDeadline:e.values.deadline||'',notes:''});
    }
    if (e.moduleId === 'support') {
      const status:SupportStatus = e.status === 'Encerrado' ? 'concluido' : e.status === 'Voluntário' ? 'voluntario' : 'convocado';
      const attendance = frequency(current,e.id);
      supportPlans.push({id:projected(e.id),studentId:s.id,classCode:s.classCode,subject:e.values.subject??'',status,attendanceRate:attendance.rate??0,attendanceRecorded:attendance.rate!==null,hasPei:s.hasPei});
    }
    if (e.moduleId === 'meeting' && e.status === 'Realizada' && /^\d{4}-\d{2}-\d{2}$/.test(e.values.date ?? '')) {
      const kinds: Record<string, TimelineCategory> = {Mentoria:'mentor_chat', 'Família':'family_meeting', College:'college_meeting'};
      timelineRecords.push({
        id:projected(e.id), studentId:s.id, classCode:s.classCode, authorUid:'workspace', authorName:e.values.recordedBy || 'Registro detalhado',
        category:kinds[e.values.kind] ?? 'observation', occurredAt:e.values.date, summary:e.values.notes || e.title,
        actionItems:'', followUpDate:'', followUpStatus:'resolvido', visibilityLevel:'mentoria',
      });
    }
    if (e.moduleId === 'task' || e.moduleId === 'council') {
      const decision = e.moduleId==='council' && e.values.councilActionVersion==='1';
      if(decision&&!canSeeManagedCouncilDecision(role)) continue;
      timelineRecords.push({
        id:projected(e.id), studentId:s.id, classCode:s.classCode, authorUid:'workspace',
        authorName:e.values.recordedBy || (decision ? 'Coordenação' : 'Gestão V2'),
        followUpOwner:e.values.owner||undefined, category:e.moduleId==='council'?'class_council':'observation',
        occurredAt:decision ? (e.values.decidedOn||e.updatedAt.slice(0,10)) : e.updatedAt.slice(0,10),
        summary:decision ? (e.values.notes||e.title) : e.title,
        actionItems:decision ? (e.values.action||'') : e.moduleId === 'task' ? e.values.details||'' : 'Consultar Gestão V2.',
        followUpDate:e.values.deadline||'', followUpStatus:['Resolvido','Encerrado'].includes(e.status)?'resolvido':e.status==='Em andamento'?'em_progresso':'aberto',
        visibilityLevel:decision?'mentoria':'geral',
        ...(decision ? {councilDecision:{term:e.values.term||'',subject:e.values.subject||'Geral'}} : {}),
      });
    }
  }
  const classRows = base.classes.map(c => ({...c,studentCount:students.filter(s=>s.classCode===c.code).length}));
  if (!classRows.some(c=>c.code==='SEM_TURMA') && students.some(s=>s.classCode==='SEM_TURMA')) {
    classRows.push({id:'SEM_TURMA',code:'SEM_TURMA',label:'Sem turma',programStage:'DP',leadMentor:'',studentCount:students.filter(s=>s.classCode==='SEM_TURMA').length,legacyDocsCount:0});
  }
  return {...base,students,classes:classRows,milestones,supportPlans,timelineRecords,alerts:reclassify(base.alerts)};
}
