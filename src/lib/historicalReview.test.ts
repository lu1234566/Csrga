import { describe, expect, test } from 'bun:test';
import { syntheticPrivateBase } from './syntheticPrivateFixture';
import { candidatePending, historicalCandidates, historicalReadingBlocks, initialHistoryDraft, makeReviewedHistory, suggestedHistoricalDraft } from './historicalReview';
import { buildMeetingReport } from './meetingReport';
import { computeCoverage } from './coverage';
import { emptyDataset, fromDocs, toDocs } from './sharedStore';
import type { DocumentSnapshot, LegacyLink } from '../types/pedagogical';

const today='2026-12-20',author={uid:'fake-uid',name:'Coordenação Fictícia'};
function fixture(){
  const dataset=syntheticPrivateBase(),student=dataset.students[0];
  dataset.sourceInfo!.sourcePolicy='separated-v1';
  const link=(id:string,category:LegacyLink['category'],studentId=student.id):LegacyLink=>({
    id,studentId,classCode:student.classCode,title:id,category,googleDocUrl:'https://docs.google.com/document/d/'+id+'/edit',migratedAt:today,
  });
  const snap=(l:LegacyLink,hasContent=true):DocumentSnapshot=>({
    linkId:l.id,studentId:l.studentId,documentId:l.id,checkedAt:today,status:'read',identity:'title_match',title:'Origem fictícia',text:'TEXTO BRUTO RESTRITO',
    dateMentions:['03/05','04/05/2026'],hasContent,
  });
  dataset.legacyLinks=[link('college','College Meeting'),link('empty','Conversa com Mentor'),link('pei','PEI'),link('incident','Ocorrência'),link('held','Reunião com Família')];
  dataset.documentSnapshots=dataset.legacyLinks.map(l=>snap(l,l.id!=='empty'));
  Object.assign(dataset.documentSnapshots[4],{status:'held',text:'',hasContent:false});
  dataset.sourceRows=[{studentId:student.id,sheet:'Demo',row:2,fields:[
    {cell:'A2',label:'Projetos',value:'Projeto complementar fictício',link:''},
    {cell:'B2',label:'E E',value:'Tema fictício EE',link:''},
    {cell:'C2',label:'Personal Project',value:'N/A',link:''},
    {cell:'D2',label:'CAS',value:'Documento CAS',link:'https://docs.google.com/document/d/cas/edit'},
    {cell:'E2',label:'Observações',value:'OBSERVAÇÃO PRIVADA',link:''},
  ]}];
  dataset.sourceResources=[{studentId:null,sheet:'Demo',row:4,fields:[{cell:'A4',label:'Projetos',value:'DADO ISOLADO',link:''}]}];
  return {dataset,student,link,snap};
}
describe('revisão histórica com origem preservada',()=>{
  test('rascunho remove rótulos de modelo isolados, mantém as linhas e não corta relatos extensos',()=>{
    expect(suggestedHistoricalDraft('DATA\r\nREGISTRO\nMentor\nPrimeira linha\nSegunda linha')).toBe('Primeira linha\nSegunda linha');
    expect(suggestedHistoricalDraft('relato '.repeat(400))).toBe('');
  });
  test('mapeia apenas campos explícitos, ignora modelos vazios, retidos e recursos isolados',()=>{
    const {dataset}=fixture(), candidates=historicalCandidates(dataset);
    expect(candidates.filter(c=>c.kind==='document')).toHaveLength(3);
    expect(candidates.flatMap(c=>c.kind==='project'?[c.type]:[]).sort()).toEqual(['extended_essay','general_project']);
    expect(JSON.stringify(candidates)).not.toContain('DADO ISOLADO');
    expect(JSON.stringify(candidates)).not.toContain('OBSERVAÇÃO PRIVADA');
    expect(historicalCandidates({...dataset,sourceMode:undefined})).toHaveLength(0);
  });
  test('não promove documento associado a estudante diferente ou repetido',()=>{
    const {dataset,student,link,snap}=fixture();
    const another={...student,id:'synthetic-other'};dataset.students.push(another);
    const cross={...link('college','College Meeting',another.id),id:'cross'};
    dataset.legacyLinks.push(cross);
    dataset.documentSnapshots!.push({...snap(cross),documentId:'college'});
    expect(historicalCandidates(dataset).some(c=>c.kind==='document'&&c.snapshot.documentId==='college')).toBe(false);
  });
  test('exige confirmação, não inventa data nem etapa; recusa data irreal e acesso geral em PEI',()=>{
    const {dataset}=fixture();const all=historicalCandidates(dataset),doc=all.find(c=>c.kind==='document'&&c.link.id==='college')!;
    const draft=initialHistoryDraft(doc);expect(draft.occurredAt).toBe('');
    expect(()=>makeReviewedHistory(doc,draft,author,today)).toThrow();
    const checked={...draft,identityConfirmed:true,reviewed:true,summary:'Resumo conferido fictício'};
    expect(()=>makeReviewedHistory(doc,checked,author,today)).toThrow();
    expect(()=>makeReviewedHistory(doc,{...checked,occurredAt:'2026-02-30'},author,today)).toThrow();
    const item=makeReviewedHistory(doc,{...checked,unknownDate:true},author,today);
    expect(item.kind).toBe('document');if(item.kind!=='document')throw Error();
    expect(item.record.occurredAt).toBe('');
    expect(item.record.historicalSource?.documentId).toBe('college');
    expect(item.record.visibilityLevel).toBe('mentoria');
    const pei=all.find(c=>c.kind==='document'&&c.link.id==='pei')!;
    expect(()=>makeReviewedHistory(pei,{...checked,unknownDate:true,visibility:'geral'},author,today)).toThrow();
    expect(computeCoverage({...dataset,timelineRecords:[item.record]},'coordenacao',today).get(item.record.studentId)?.contacts.college_meeting.last).toBe('');
  });
  test('projeto revisado tem etapa desconhecida até confirmação e não gera duplicata',()=>{
    const {dataset}=fixture(),project=historicalCandidates(dataset).find(c=>c.kind==='project')!;
    const item=makeReviewedHistory(project,{...initialHistoryDraft(project),identityConfirmed:true,reviewed:true},author,today);
    if(item.kind!=='project')throw Error();
    expect(item.record.stageStatus).toBe('nao_informado');
    expect(item.record.historicalSource?.kind).toBe('spreadsheet');
    dataset.milestones.push(item.record);
    const now=historicalCandidates(dataset).find(c=>c.id===project.id)!;
    expect(candidatePending(now)).toBe(false);
    expect(()=>makeReviewedHistory(now,initialHistoryDraft(now),author,today)).toThrow();
  });
  test('relatórios internos mostram pendências e projetos da planilha; família só conteúdo revisado e selecionado',()=>{
    const {dataset,student}=fixture();
    const args={dataset,student,role:'coordenacao' as const,period:{from:'',to:''},today,hostname:'localhost'};
    const body=(audience:'family'|'staff',approvedFamilyIds:string[]=[])=>JSON.stringify(buildMeetingReport({...args,audience,approvedFamilyIds}));
    expect(body('staff')).toContain('Tema fictício EE');expect(body('staff')).toContain('revisão pendente');
    expect(body('staff')).not.toContain('TEXTO BRUTO');expect(body('family')).not.toContain('Tema fictício EE');
    const candidate=historicalCandidates(dataset).find(c=>c.kind==='document'&&c.link.id==='college')!;
    const item=makeReviewedHistory(candidate,{...initialHistoryDraft(candidate),identityConfirmed:true,reviewed:true,summary:'Resumo pedagógico aprovado',unknownDate:true,visibility:'geral'},author,today);
    if(item.kind!=='document')throw Error();
    dataset.timelineRecords.push(item.record);
    expect(body('staff')).toContain('Resumo pedagógico aprovado');
    expect(body('family')).not.toContain('Resumo pedagógico aprovado');
    expect(body('family',[item.record.id])).toContain('Resumo pedagógico aprovado');
    expect(JSON.stringify(buildMeetingReport({...args,audience:'staff',period:{from:'2026-01-01',to:today}}))).not.toContain('Resumo pedagógico aprovado');
    const original=dataset.documentSnapshots![0].text;
    const docs=toDocs({dataset,entries:[]});
    const restored=fromDocs(new Map([...docs].map(([path,json])=>[path,{...JSON.parse(json),_at:1,_by:'fake'}]))).dataset;
    expect(restored.timelineRecords[0].historicalSource?.documentId).toBe('college');
    expect(restored.documentSnapshots![0].text).toBe(original);
    expect(candidatePending(historicalCandidates(restored).find(c=>c.id===candidate.id)!)).toBe(false);
    expect(emptyDataset().timelineRecords).toHaveLength(0);
  });
});

test('blocos longos preservam palavras e a ordem da transcrição',()=>{
 const source='Primeiro relato.\n\nSegundo relato! Com acentos. '+('Uma frase completa. '.repeat(75));
 const blocks=historicalReadingBlocks(source,100);
 expect(blocks.length).toBeGreaterThan(1);
 expect(blocks.join(' ').replace(/\s+/g,' ').trim()).toBe(source.replace(/\s+/g,' ').trim());
});
