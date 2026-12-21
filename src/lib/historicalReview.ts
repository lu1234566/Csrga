import type {
  AcademicMilestone, DocumentSnapshot, HubDataset, LegacyLink, MilestoneStatus, MilestoneType,
  Student, TimelineCategory, TimelineRecord, VisibilityLevel,
} from '../types/pedagogical';
import { canonicalDocument } from './reconciliation';
import { validateTimelineInput, MILESTONE_STATUS_LABELS } from './pedagogicalLogic';

export type HistoricalDocument = {
  kind:'document'; id:string; student:Student; link:LegacyLink; snapshot:DocumentSnapshot;
  category:TimelineCategory; restricted:boolean; identityUncertain:boolean; reviewed:boolean;
};
export type HistoricalProject = {
  kind:'project'; id:string; student:Student; type:MilestoneType; sheet:string; cell:string;
  value:string; reviewed:boolean; existing:boolean;
};
export type HistoricalCandidate = HistoricalDocument | HistoricalProject;
export type HistoryDraft = {
  identityConfirmed:boolean; reviewed:boolean; summary:string; occurredAt:string; unknownDate:boolean;
  visibility:VisibilityLevel; actionItems:string; followUpDate:string; projectStatus:MilestoneStatus;
};
export type HistoricalItem =
  | {kind:'document'; record:TimelineRecord}
  | {kind:'project'; record:AcademicMilestone};
const categories: Partial<Record<LegacyLink['category'], TimelineCategory>> = {
  'Conversa com Mentor':'mentor_chat', 'Reunião com Família':'family_meeting',
  'College Meeting':'college_meeting', 'Ocorrência':'incident',
};
const restrictedCategories = new Set<LegacyLink['category']>(['Ocorrência','PEI','Observação','Outro documento','Reunião com coordenação']);
const fold = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const projectLabels: Record<string, MilestoneType> = {
  'personal project':'personal_project', 'e e':'extended_essay', 'ee':'extended_essay',
  'extended essay':'extended_essay', 'projetos':'general_project', 'projeto':'general_project',
};
function hasProject(value:string) {
  const v=fold(value);
  return Boolean(v) && !['n a','na','n','nao','nenhum','nenhuma','nao possui','nao se aplica','sem projeto','sem tema','nao informado','nao informada','a definir','x'].includes(v);
}
/** A fila é derivada da origem que já está no Firebase: não duplica nem altera os pacotes. */
export function historicalCandidates(dataset:HubDataset): HistoricalCandidate[] {
  if(dataset.sourceMode!=='local')return [];
  const students=new Map(dataset.students.map(s=>[s.id,s]));
  const links=new Map(dataset.legacyLinks.map(l=>[l.id,l]));
  const documentStudents=new Map<string,Set<string>>();
  for(const link of dataset.legacyLinks) {
    const id=canonicalDocument(link.googleDocUrl)?.id;
    if(!id)continue;
    const set=documentStudents.get(id)??new Set<string>();set.add(link.studentId);documentStudents.set(id,set);
  }
  const reviewedDocs=new Set(dataset.timelineRecords.flatMap(r=>r.historicalSource?.kind==='document'
    ? [r.studentId+'|'+r.historicalSource.documentId] : []));
  const seen=new Set<string>();
  const result:HistoricalCandidate[]=[];
  for(const snapshot of dataset.documentSnapshots??[]) {
    if(snapshot.status!=='read'||!snapshot.hasContent||!snapshot.text.trim()||
      !['title_match','row_only'].includes(snapshot.identity))continue;
    const link=links.get(snapshot.linkId),student=students.get(snapshot.studentId);
    if(!link||!student||link.studentId!==student.id||canonicalDocument(link.googleDocUrl)?.id!==snapshot.documentId)continue;
    // A mesma origem em dois cadastros não deve ser promovida a nenhum deles.
    if(documentStudents.get(snapshot.documentId)?.size!==1)continue;
    const key=student.id+'|'+snapshot.documentId;
    if(seen.has(key))continue;seen.add(key);
    const id='historical-document:'+key;
    result.push({kind:'document',id,student,link,snapshot,
      category:categories[link.category]??'observation',
      restricted:restrictedCategories.has(link.category),
      identityUncertain:snapshot.identity!=='title_match',
      reviewed:reviewedDocs.has(key)||dataset.timelineRecords.some(r=>r.id===id)});
  }
  const projects=new Map<string,HistoricalProject>();
  const milestoneKeys=new Set(dataset.milestones.map(m=>m.studentId+'|'+m.type));
  for(const row of dataset.sourceRows??[]) {
    const student=row.studentId?students.get(row.studentId):undefined;if(!student)continue;
    for(const field of row.fields) {
      const type=projectLabels[fold(field.label)],value=field.value.trim();
      if(!type||field.link||!hasProject(value))continue;
      const key=student.id+'|'+type,id='historical-project:'+key;
      const previous=projects.get(key);
      if(previous){if(previous.value!==value)previous.value+='\n'+value;continue;}
      projects.set(key,{kind:'project',id,student,type,sheet:row.sheet,cell:field.cell,value,
        reviewed:dataset.milestones.some(m=>m.id===id),existing:milestoneKeys.has(key)});
    }
  }
  return [...result,...projects.values()].sort((a,b)=>a.student.classCode.localeCompare(b.student.classCode)||
    a.student.fullName.localeCompare(b.student.fullName,'pt-BR')||a.id.localeCompare(b.id));
}
export const candidatePending=(candidate:HistoricalCandidate)=>!candidate.reviewed&&!(candidate.kind==='project'&&candidate.existing);

/** Somente formatação reversível: os cabeçalhos isolados do modelo não são relatos.
 * Não adivinha separações de palavras, autoria, datas ou conteúdo ausente. */
export function suggestedHistoricalDraft(text:string) {
  const headers=new Set(['data','registro','mentor','responsavel','professor','data horario','aula','descricao','pai responsavel','professor responsavel']);
  const cleaned=text.replace(/\r\n?/g,'\n').split('\n').map(line=>line.trim())
    .filter(line=>!headers.has(fold(line))).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  // Não corta um relato longo no meio, o que poderia perder contexto.
  return cleaned.length>=5&&cleaned.length<=2500?cleaned:'';
}

/** Divide documentos longos em blocos de leitura, sem resumir nem inventar separações.
 * Mantém todas as palavras; uma frase excepcionalmente longa fica inteira. */
export function historicalReadingBlocks(text:string,max=900):string[]{
 const original=text.replace(/\r\n?/g,'\n').trim();
 if(!original)return [];
 const chunks=original.match(/[^.!?\n]+[.!?]+(?:[”"']+)?|[^.!?\n]+|[.!?]+|\n+/g)??[original];
 const out:string[]=[];let block='';
 for(const part of chunks){
  if(block.trim()&&(block.length+part.length>max||part.includes('\n\n'))){out.push(block.trim());block='';}
  block+=part;
 }
 if(block.trim())out.push(block.trim());
 return out;
}

export function initialHistoryDraft(candidate:HistoricalCandidate):HistoryDraft {
  return {identityConfirmed:false,reviewed:false,summary:candidate.kind==='project'?candidate.value:suggestedHistoricalDraft(candidate.snapshot.text),
    occurredAt:'',unknownDate:false,visibility:candidate.kind==='document'&&candidate.restricted?'restrito_coordenacao':'mentoria',
    actionItems:'',followUpDate:'',projectStatus:'nao_informado'};
}

function validDate(iso:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;
  const d=new Date(iso+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso;
}
export function makeReviewedHistory(candidate:HistoricalCandidate,draft:HistoryDraft,author:{uid:string;name:string},today:string):HistoricalItem {
  if(!candidatePending(candidate))throw new Error('Esta origem já foi registrada. Atualize a lista.');
  if(!draft.identityConfirmed||!draft.reviewed)throw new Error('Confirme o vínculo e a revisão do conteúdo antes de salvar.');
  const summary=draft.summary.trim();
  if(summary.length<3||summary.length>2500)throw new Error('Informe texto revisado com 3 a 2.500 caracteres.');
  if(candidate.kind==='project') {
    if(!Object.hasOwn(MILESTONE_STATUS_LABELS,draft.projectStatus))throw new Error('Etapa inválida.');
    return {kind:'project',record:{id:candidate.id,studentId:candidate.student.id,classCode:candidate.student.classCode,
      type:candidate.type,stageStatus:draft.projectStatus,titleOrTopic:summary,subjectArea:'',supervisorName:'',nextDeadline:'',notes:'',
      historicalSource:{kind:'spreadsheet',sheet:candidate.sheet,cell:candidate.cell,reviewedAt:today}}};
  }
  if(candidate.restricted&&draft.visibility!=='restrito_coordenacao')throw new Error('Esta origem deve permanecer restrita à coordenação.');
  if(!['geral','mentoria','restrito_coordenacao'].includes(draft.visibility))throw new Error('Visibilidade inválida.');
  if(!draft.occurredAt&&!draft.unknownDate)throw new Error('Informe a data verificada ou marque que a data não foi confirmada.');
  if(draft.occurredAt&&(!validDate(draft.occurredAt)||draft.occurredAt>today))throw new Error('Data do relato inválida ou futura.');
  if(draft.followUpDate&&(!validDate(draft.followUpDate)||!draft.actionItems.trim()))throw new Error('O prazo precisa ser válido e ter um encaminhamento.');
  const input=validateTimelineInput({category:candidate.category,summary,actionItems:draft.actionItems,
    followUpDate:draft.followUpDate,role:'coordenacao',...(draft.occurredAt?{occurredAt:draft.occurredAt}:{}),today});
  if(!input.valid)throw new Error(Object.values(input.errors)[0]??'Registro inválido.');
  return {kind:'document',record:{id:candidate.id,studentId:candidate.student.id,classCode:candidate.student.classCode,
    authorUid:author.uid,authorName:author.name,category:candidate.category,occurredAt:draft.occurredAt,summary,
    actionItems:draft.actionItems.trim(),followUpDate:draft.followUpDate,followUpStatus:draft.actionItems.trim()?'aberto':'resolvido',
    visibilityLevel:draft.visibility,historicalSource:{kind:'document',linkId:candidate.link.id,documentId:candidate.snapshot.documentId,reviewedAt:today}}};
}
