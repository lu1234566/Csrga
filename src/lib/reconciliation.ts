import type { WorkspaceEntry } from '../components/WorkspaceV2';
import type { HubDataset, LegacyLink } from '../types/pedagogical';

export const DOC_CHECK_MODULE='document-access-check';
export const checkStatusLabels = {
  unreviewed:'Não verificado', opens:'Abriu para a conta testada', denied:'Acesso não apareceu para a conta testada',
} as const;
export type DocCheckStatus=keyof typeof checkStatusLabels;
export type DocCheckInput={linkId:string;status:DocCheckStatus};

export function canonicalDocument(url:string) {
  try {
    const u=new URL(url);
    if(u.origin!=='https://docs.google.com'||u.username||u.password)return null;
    const id=u.pathname.match(/^\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/[^?#]*)?$/)?.[1];
    return id ? {id,href:`https://docs.google.com/document/d/${id}/edit`} : null;
  } catch {return null;}
}

export function reviewLinks(dataset:HubDataset, entries:WorkspaceEntry[]) {
  const students=new Map(dataset.students.map(s=>[s.id,s]));
  const checks=new Map(entries.filter(e=>e.moduleId===DOC_CHECK_MODULE).map(e=>[e.values.linkId,e]));
  return dataset.legacyLinks.flatMap(link=>{
    const student=students.get(link.studentId);
    const document=canonicalDocument(link.googleDocUrl);
    if(!student||!document)return [];
    const stored=checks.get(link.id);
    const isMatch=stored?.studentId===link.studentId&&stored.values.documentId===document.id;
    const status:DocCheckStatus=isMatch&&(stored.status==='opens'||stored.status==='denied')?stored.status:'unreviewed';
    return [{link,student,document,status,checkedAt:status==='unreviewed'?'':(stored?.values.checkedAt??'')}];
  });
}

export function makeDocCheck(input:DocCheckInput, link:LegacyLink, year:number, today:string):WorkspaceEntry|null {
  if(link.id!==input.linkId)throw new Error('Vínculo incorreto.');
  const doc=canonicalDocument(link.googleDocUrl);
  if(!doc||!Object.hasOwn(checkStatusLabels,input.status))throw new Error('Resultado de conferência inválido.');
  if(input.status==='unreviewed')return null;
  return {id:DOC_CHECK_MODULE+':'+link.id,moduleId:DOC_CHECK_MODULE,studentId:link.studentId,year,
    title:'Conferência manual de acesso',status:input.status,updatedAt:new Date().toISOString(),
    values:{linkId:link.id,documentId:doc.id,checkedAt:today}};
}

export function reconciliationSummary(dataset:HubDataset, links:ReturnType<typeof reviewLinks>) {
  const source=dataset.sourceInfo;
  const linked=links.length;
  const pending=dataset.etlAnomalies.filter(a=>a.status==='Revisão Manual');
  const isolated=dataset.sourceResources??[];
  const sourceCells=(dataset.sourceRows??[]).reduce((n,row)=>n+row.fields.length,0);
  const isolatedCells=isolated.filter(row=>row.row>1).reduce((n,row)=>n+row.fields.length,0);
  return {
    files:source?.files, students:dataset.students.length,
    unassignedClasses:dataset.students.filter(s=>s.classCode==='SEM_TURMA').length,
    emailLinks:source?.emailLinks??dataset.students.filter(s=>s.hasMailtoInSource).length,
    originalDocumentLinks:source?.originalDocumentLinks, linked,
    notListable:Math.max(0,dataset.legacyLinks.length-linked),
    pending:pending.length, reviewed:dataset.etlAnomalies.length-pending.length,
    sourceCells:source?sourceCells:undefined, isolatedCells:source?isolatedCells:undefined,
    sourceHeaders:source?isolated.filter(r=>r.row===1).reduce((n,row)=>n+row.fields.length,0):undefined,
    unreviewed:links.filter(r=>r.status==='unreviewed').length,
    opens:links.filter(r=>r.status==='opens').length,
    denied:links.filter(r=>r.status==='denied').length,
  };
}
