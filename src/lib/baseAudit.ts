import type { HubDataset } from '../types/pedagogical';
import type { WorkspaceEntry } from '../components/WorkspaceV2';
import { candidatePending, historicalCandidates, initialHistoryDraft } from './historicalReview';
import { canonicalDocument } from './reconciliation';

const duplicates = (values:string[]) => values.length-new Set(values).size;
export function auditBase(dataset:HubDataset,entries:WorkspaceEntry[]=[]){
  const ids=new Set(dataset.students.map(s=>s.id)),classes=new Set(dataset.classes.map(c=>c.code));
  const linked=dataset.legacyLinks, snapshots=dataset.documentSnapshots??[], linkedById=new Map(linked.map(l=>[l.id,l]));
  const candidates=historicalCandidates(dataset), pending=candidates.filter(candidatePending);
  const docs=pending.filter(c=>c.kind==='document'), projects=pending.filter(c=>c.kind==='project');
  const orphanRecords=[...dataset.milestones,...dataset.supportPlans,...dataset.timelineRecords,...dataset.alerts,...linked,...entries].filter(r=>!ids.has(r.studentId)).length+
    Object.keys(dataset.peiRecords).filter(id=>!ids.has(id)).length;
  const invalidSnapshots=snapshots.filter(s=>{ const l=linkedById.get(s.linkId);return !l||l.studentId!==s.studentId||canonicalDocument(l.googleDocUrl)?.id!==s.documentId;}).length;
  const integrity=[
    {label:'Identificadores duplicados de estudantes',count:duplicates(dataset.students.map(s=>s.id))},
    {label:'Estudantes com turma inexistente',count:dataset.students.filter(s=>!classes.has(s.classCode)).length},
    {label:'Registros sem estudante existente',count:orphanRecords},
    {label:'Vínculos documentais duplicados',count:duplicates(linked.map(l=>l.id))},
    {label:'Transcrições com vínculo divergente',count:invalidSnapshots},
    {label:'Transcrições duplicadas por vínculo',count:duplicates(snapshots.map(s=>s.linkId))},
    {label:'Registros estruturados com ID duplicado',count:[dataset.milestones,dataset.supportPlans,dataset.timelineRecords,dataset.alerts,entries].reduce((n,rows)=>n+duplicates(rows.map(x=>x.id)),0)},
  ];
  const pendingData=[
    {label:'Estudantes sem matrícula (RA)',count:dataset.students.filter(s=>!s.raCode.trim()).length},
    {label:'Estudantes sem e-mail institucional',count:dataset.students.filter(s=>!s.institutionalEmail.trim()).length},
    {label:'Estudantes sem turma definida',count:dataset.students.filter(s=>s.classCode==='SEM_TURMA').length},
    {label:'Turmas sem mentor informado',count:dataset.classes.filter(c=>c.code!=='SEM_TURMA'&&!c.leadMentor.trim()).length},
    {label:'Documentos sem transcrição vinculada',count:linked.filter(l=>!snapshots.some(s=>s.linkId===l.id)).length},
    {label:'Documentos com conteúdo ainda sem registro revisado',count:docs.length},
    {label:'Projetos da planilha ainda sem conferência',count:projects.length},
    {label:'Documentos longos que precisam de síntese',count:docs.filter(c=>!initialHistoryDraft(c).summary).length},
    {label:'Documentos com identidade apenas pela planilha',count:docs.filter(c=>c.identityUncertain).length},
    {label:'Anomalias de importação ainda não conciliadas',count:dataset.etlAnomalies.filter(a=>a.status==='Revisão Manual').length},
  ];
  return {students:dataset.students.length,links:linked.length,snapshots:snapshots.length,documentContent:snapshots.filter(s=>s.hasContent).length,
    emptyTemplates:snapshots.filter(s=>s.status==='read'&&!s.hasContent).length,
    withheld:snapshots.filter(s=>s.status!=='read').length,
    classes:dataset.classes.map(c=>({code:c.code,students:dataset.students.filter(s=>s.classCode===c.code).length})),
    integrity,pendingData};
}
