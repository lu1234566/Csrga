import type { HubDataset, SourceRow } from '../types/pedagogical';
import type { WorkspaceEntry } from '../components/WorkspaceV2';
import { validateTeam } from './team';
const validClasses=new Set(['1MIN1','2MIN1','2MIN2','3MIN1','SEM_TURMA']);
const FORMAT='mentoria360-local-v2';
export type PrivateBaseFile = { dataset: HubDataset; entries: WorkspaceEntry[] };
/** Reads an import file or a backup: the dataset and, in a backup, the detailed records (matrículas, college, sessões). */
export async function readPrivateBackup(file:File):Promise<PrivateBaseFile>{
  if(file.size>15_000_000)throw new Error('Arquivo acima de 15 MB.');
  let parsed:{format?:unknown;dataset?:unknown;workspaceEntries?:unknown};
  try { parsed=JSON.parse(await file.text()); } catch { throw new Error('O arquivo não é um JSON válido.'); }
  if(parsed?.format!==FORMAT)throw new Error('Formato inválido. Selecione o JSON de importação Mentoria360.');
  const dataset=validatePrivateDataset(parsed.dataset);
  const entries=parsed.workspaceEntries===undefined?[]:validateWorkspaceEntries(parsed.workspaceEntries,dataset);
  return {dataset,entries};
}
export async function readPrivateBase(file:File):Promise<HubDataset>{
  return (await readPrivateBackup(file)).dataset;
}
/** Same format as the import file, so it can be imported again into an empty shared base or into a local vault. */
export function serializeBackup(dataset:HubDataset,entries:WorkspaceEntry[],exportedAt:string){
  return JSON.stringify({format:FORMAT,backup:{exportedAt,students:dataset.students.length,entries:entries.length},dataset,workspaceEntries:entries});
}
export function validateWorkspaceEntries(input:unknown,dataset:HubDataset):WorkspaceEntry[]{
  const ids=new Set(dataset.students.map(student=>student.id));
  if(!Array.isArray(input)||input.some(entry=>
    !entry || !ids.has(entry.studentId) || !Number.isInteger(entry.year) ||
    !['id','moduleId','title','status','updatedAt'].every(key=>typeof entry[key]==='string') ||
    !entry.values || typeof entry.values!=='object' || Array.isArray(entry.values) ||
    Object.values(entry.values).some(value=>typeof value!=='string')
  ))throw new Error('Registros detalhados inválidos.');
  return input as WorkspaceEntry[];
}
export function validatePrivateDataset(input:unknown):HubDataset{
  const d=input as HubDataset;
  if(!d||d.sourceMode!=='local'||!d.sourceInfo||!d.peiRecords||typeof d.peiRecords!=='object'||Array.isArray(d.peiRecords))throw new Error('Base inválida.');
  for(const key of ['classes','students','milestones','supportPlans','timelineRecords','alerts','legacyLinks','auditLogs','etlAnomalies','sourceRows','sourceResources'] as const)if(!Array.isArray(d[key]))throw new Error('Campo ausente: '+key);
  const ids=new Set<string>();
  for(const s of d.students){
    if(!s||typeof s.id!=='string'||!/^[A-Za-z0-9_-]{1,180}$/.test(s.id)||ids.has(s.id)||typeof s.fullName!=='string'||!s.fullName.trim()||!validClasses.has(s.classCode)||typeof s.institutionalEmail!=='string'||typeof s.raCode!=='string'||!Array.isArray(s.areasOfInterest)||!Array.isArray(s.clubs)||!Array.isArray(s.olympiads))throw new Error('Estudante inválido ou duplicado.');
    ids.add(s.id);
  }
  const classIds=new Set<string>();
  for(const c of d.classes){
    if(!c||!validClasses.has(c.code)||c.id!==c.code||classIds.has(c.id)||typeof c.label!=='string')throw new Error('Turma inválida ou duplicada.');
    classIds.add(c.id);
  }
  for(const key of ['milestones','supportPlans','timelineRecords','alerts'] as const){
    for(const item of d[key])if(!item||typeof item.id!=='string'||!ids.has(item.studentId)||!validClasses.has(item.classCode))throw new Error('Registro vinculado inválido: '+key);
  }
  for(const [studentId,pei] of Object.entries(d.peiRecords))if(!ids.has(studentId)||pei?.studentId!==studentId)throw new Error('PEI sem estudante válido.');
  for(const row of [...(d.sourceRows??[]),...(d.sourceResources??[])] as SourceRow[]){
    if(!row||typeof row.sheet!=='string'||!Number.isInteger(row.row)||!Array.isArray(row.fields)||row.studentId&&!ids.has(row.studentId))throw new Error('Linha de origem inválida.');
    for(const f of row.fields)if(!f||typeof f.label!=='string'||typeof f.value!=='string'||typeof f.cell!=='string'||typeof f.link!=='string')throw new Error('Campo de origem inválido.');
  }
  for(const l of d.legacyLinks){
    if(!l||!ids.has(l.studentId)||typeof l.googleDocUrl!=='string')throw new Error('Vínculo documental inválido.');
    const u=new URL(l.googleDocUrl);
    if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||u.username||u.password||u.port||!/^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname))throw new Error('Link de documento inválido.');
  }
  if(d.documentSnapshots!==undefined){
    if(!Array.isArray(d.documentSnapshots)) throw new Error('Conteúdo documental inválido.');
    const links=new Map(d.legacyLinks.map(l=>[l.id,l]));
    const seen=new Set<string>();
    for(const s of d.documentSnapshots){
      const link=links.get(s?.linkId);
      const docId=link && new URL(link.googleDocUrl).pathname.match(/^\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/)?.[1];
      if(!s||!link||seen.has(s.linkId)||s.studentId!==link.studentId||s.documentId!==docId
        || !['read','held','denied','error','unverified'].includes(s.status)
        || !['title_match','row_only','title_conflict','not_checked'].includes(s.identity)
        || typeof s.checkedAt!=='string'||typeof s.title!=='string'||typeof s.text!=='string'||typeof s.hasContent!=='boolean'
        || !Array.isArray(s.dateMentions)||s.dateMentions.some(x=>typeof x!=='string')
        || (s.status!=='read' && (s.text||s.title||s.dateMentions.length||s.hasContent))
        || (s.status==='read'&&!['title_match','row_only'].includes(s.identity)))throw new Error('Conteúdo documental inválido ou sem vínculo.');
      seen.add(s.linkId);
    }
  }
  if(d.team!==undefined)d.team=validateTeam(d.team);
  if(d.students.some(s=>s.registrationSource!==undefined&&!["manual","batch"].includes(s.registrationSource)))throw new Error("Origem de cadastro inválida.");
  if(d.sourceInfo.namedRows!==d.students.filter(s=>!s.registrationSource).length)throw new Error('Contagem de estudantes divergente.');
  return d;
}
