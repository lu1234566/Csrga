import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import type { LegacyLink } from '../types/pedagogical';
import { isReviewedDate, reviewableDocument } from './reviewedDocument';
import { buildMeetingReport } from './meetingReport';

test('only matched, readable pedagogical documents can be summarized, and the summary stays internal', () => {
  const dataset = createPresentationDataset();
  dataset.sourceMode = 'local';
  const [student, other] = dataset.students;
  const link: LegacyLink = {id:'meeting', studentId:student.id, classCode:student.classCode, category:'College Meeting',
    title:'Documento fictício', googleDocUrl:'https://docs.google.com/document/d/sintetico/edit', migratedAt:'2026-12-01'};
  dataset.legacyLinks = [link];
  dataset.documentSnapshots = [{linkId:link.id, studentId:student.id, documentId:'sintetico', checkedAt:'2026-12-02',
    status:'read', identity:'row_only', title:'Fictício', text:'TRANSCRIÇÃO NÃO REVISADA', dateMentions:[], hasContent:true}];
  expect(reviewableDocument(dataset,'coordenacao',student.id,link.id)?.category).toBe('college_meeting');
  expect(reviewableDocument(dataset,'mentor',student.id,link.id)).toBeUndefined();
  expect(reviewableDocument(dataset,'coordenacao',other.id,link.id)).toBeUndefined();
  dataset.documentSnapshots[0].identity='title_conflict';
  expect(reviewableDocument(dataset,'coordenacao',student.id,link.id)).toBeUndefined();
  dataset.documentSnapshots[0].identity='title_match';
  dataset.documentSnapshots[0].hasContent=false;
  expect(reviewableDocument(dataset,'coordenacao',student.id,link.id)).toBeUndefined();
  dataset.documentSnapshots[0].hasContent=true;
  for(const category of ['PEI','Ocorrência'] as const) {
    link.category=category;
    expect(reviewableDocument(dataset,'coordenacao',student.id,link.id)).toBeUndefined();
  }
  dataset.timelineRecords.push({id:'reviewed',studentId:student.id,classCode:student.classCode,category:'college_meeting',
    occurredAt:'2026-12-02',summary:'Resumo conferido',authorUid:'demo',authorName:'Demo',visibilityLevel:'mentoria',
    actionItems:'',followUpDate:'',followUpStatus:'resolvido',reviewedSourceLinkId:'meeting'});
  dataset.sourceRows=[{studentId:student.id,sheet:'Demo',row:2,fields:[
    {label:'Extended Essay',cell:'I2',value:'Tema fictício',link:''},
    {label:'E E',cell:'J2',value:'Artes visuais',link:''},
    {label:' Personal  Project ',cell:'L2',value:'Horta da escola',link:''},
    {label:'Projetos',cell:'M2',value:'-',link:''},
    {label:'CAS',cell:'N2',value:'Documento CAS',link:'https://docs.google.com/document/d/sintetico-cas/edit'},
    {label:'Saúde',cell:'K2',value:'NÃO EXPOR',link:''},
  ]},{studentId:other.id,sheet:'Demo',row:3,fields:[{label:'Extended Essay',cell:'I3',value:'OUTRO ESTUDANTE',link:''}]}];
  const args={dataset,student,role:'coordenacao' as const,period:{from:'',to:''}};
  const staff=JSON.stringify(buildMeetingReport({...args,audience:'staff'}));
  const family=JSON.stringify(buildMeetingReport({...args,audience:'family',approvedFamilyIds:['reviewed']}));
  expect(staff).toContain('Resumo conferido');
  expect(staff).toContain('Tema fictício');
  // The real spreadsheets write the Extended Essay header as "E E".
  expect(staff).toContain('Artes visuais');
  expect(staff).toContain('Extended Essay · planilha de origem');
  expect(staff).not.toContain('E E · planilha');
  expect(staff).toContain('Horta da escola');
  expect(staff).not.toContain('Documento CAS');
  for(const text of ['TRANSCRIÇÃO NÃO REVISADA','NÃO EXPOR','OUTRO ESTUDANTE']) expect(staff).not.toContain(text);
  expect(family).not.toContain('Resumo conferido');
  expect(family).not.toContain('Tema fictício');
  expect(family).not.toContain('Artes visuais');
  // An imported or altered visibility flag must not make a source summary family-shareable.
  dataset.timelineRecords.find(r=>r.id==='reviewed')!.visibilityLevel='geral';
  expect(JSON.stringify(buildMeetingReport({...args,audience:'family',approvedFamilyIds:['reviewed']}))).not.toContain('Resumo conferido');
});

test('does not invent dates or accept invalid dates',()=>{
  for(const d of ['','2026-02-30','2027-01-01','01/12/2026']) expect(isReviewedDate(d,'2026-12-20')).toBe(false);
  expect(isReviewedDate('2026-12-20','2026-12-20')).toBe(true);
});
