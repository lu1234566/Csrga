import type { HubDataset, SourceRow } from '../types/pedagogical';
const validClasses=new Set(['1MIN1','2MIN1','2MIN2','3MIN1','SEM_TURMA']);
export async function readPrivateBase(file:File):Promise<HubDataset>{
  if(file.size>15_000_000)throw new Error('Arquivo acima de 15 MB.');
  const parsed=JSON.parse(await file.text());
  if(parsed?.format!=='mentoria360-local-v2')throw new Error('Formato inválido. Selecione o JSON de importação Mentoria360.');
  const d=parsed.dataset as HubDataset;
  if(!d||d.sourceMode!=='local'||!d.sourceInfo||!d.peiRecords)throw new Error('Base inválida.');
  for(const key of ['classes','students','milestones','supportPlans','timelineRecords','alerts','legacyLinks','auditLogs','etlAnomalies','sourceRows','sourceResources'] as const)if(!Array.isArray(d[key]))throw new Error('Campo ausente: '+key);
  const ids=new Set<string>();
  for(const s of d.students){
    if(typeof s.id!=='string'||ids.has(s.id)||typeof s.fullName!=='string'||!s.fullName.trim()||!validClasses.has(s.classCode)||typeof s.institutionalEmail!=='string'||typeof s.raCode!=='string'||!Array.isArray(s.areasOfInterest)||!Array.isArray(s.clubs)||!Array.isArray(s.olympiads))throw new Error('Estudante inválido ou duplicado.');
    ids.add(s.id);
  }
  for(const row of [...(d.sourceRows??[]),...(d.sourceResources??[])] as SourceRow[]){
    if(typeof row.sheet!=='string'||!Number.isInteger(row.row)||!Array.isArray(row.fields)||row.studentId&&!ids.has(row.studentId))throw new Error('Linha de origem inválida.');
    for(const f of row.fields)if(typeof f.label!=='string'||typeof f.value!=='string'||typeof f.cell!=='string'||typeof f.link!=='string')throw new Error('Campo de origem inválido.');
  }
  for(const l of d.legacyLinks){
    if(!ids.has(l.studentId)||typeof l.googleDocUrl!=='string')throw new Error('Vínculo documental inválido.');
    const u=new URL(l.googleDocUrl);
    if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||!/^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+/.test(u.pathname))throw new Error('Link de documento inválido.');
  }
  if(d.sourceInfo.namedRows!==d.students.length)throw new Error('Contagem de estudantes divergente.');
  return d;
}
