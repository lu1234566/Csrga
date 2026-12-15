import { describe, expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { buildMeetingReport, selectBatchStudents } from './meetingReport';
import { renderMeetingPdf, renderMeetingZip } from './meetingReportFiles';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';

function fixture(){
  const dataset=createPresentationDataset(new Date('2026-12-15T15:00:00Z'));
  const student=dataset.students[0];
  const timeline=dataset.timelineRecords[0];
  dataset.timelineRecords.push(
    {...timeline,id:'secret',visibilityLevel:'restrito_coordenacao',summary:'SIGILOSO: x'},
    {...timeline,id:'incident',category:'incident',summary:'OCORRÊNCIA: x'},
    {...timeline,id:'mentoria',visibilityLevel:'mentoria',summary:'INTERNO: y'},
  );
  dataset.supportPlans.push({id:'support',studentId:student.id,classCode:student.classCode,subject:'Matemática',attendanceRate:0,hasPei:false,status:'convocado',attendanceRecorded:false});
  return {dataset,student,timeline};
}
const noRange={from:'',to:''};

describe('relatório de reunião individual',()=>{
  test('família exige revisão por registro e ignora tentativas de incluir registros protegidos ou de outro aluno',()=>{
    const {dataset,student,timeline}=fixture();
    const params={dataset,student,role:'coordenacao' as const,audience:'family' as const,period:noRange};
    expect(JSON.stringify(buildMeetingReport(params))).not.toContain(timeline.summary);
    const body=JSON.stringify(buildMeetingReport({...params,approvedFamilyIds:[timeline.id,'secret','incident','mentoria','demo-theo-council']}));
    expect(body).toContain(timeline.summary);
    expect(body).not.toContain('SIGILOSO');
    expect(body).not.toContain('INTERNO');
    expect(body).not.toContain('OCORRÊNCIA');
    expect(body).not.toContain('enunciados');
  });

  test('modo interno tem histórico pedagógico autorizado; período não apaga encaminhamento ainda aberto',()=>{
    const {dataset,student}=fixture();
    const report=buildMeetingReport({dataset,student,role:'coordenacao',audience:'staff',period:{from:'2026-12-14',to:'2026-12-15'},today:'2026-12-15'});
    expect(report.sections.find(s=>s.title==='Histórico no período')?.rows).toHaveLength(0);
    const body=JSON.stringify(report);
    expect(body).toContain('Revisar o plano');
    expect(body).toContain('Prazo vencido');
    expect(body).toContain('Frequência não confirmada');
    expect(body).not.toContain('0%');
    expect(body).not.toContain('SIGILOSO');
    expect(body).not.toContain('OCORRÊNCIA');
    const full=buildMeetingReport({dataset,student,role:'coordenacao',audience:'staff',period:noRange});
    expect(JSON.stringify(full)).toContain('INTERNO: y');
  });

  test('professor não gera relatório interno e perfil de eventos não gera relatório individual',()=>{
    const {dataset,student}=fixture();
    expect(()=>buildMeetingReport({dataset,student,role:'professor',audience:'staff',period:noRange})).toThrow();
    expect(()=>buildMeetingReport({dataset,student,role:'apoio_eventos',audience:'family',period:noRange})).toThrow();
  });

  test('anexo integral fica no cofre localhost e nunca inclui recursos isolados ou de outro aluno',()=>{
    const {dataset,student}=fixture();
    dataset.sourceMode='local';
    dataset.sourceInfo={namedRows:4,emailLinks:0,documentLinks:1,distinctDocumentIds:1,unassignedRows:1,files:1,sourcePolicy:'separated-v1'};
    dataset.sourceRows=[
      {studentId:student.id,sheet:'Turma demo',row:2,fields:[{cell:'C2',label:'Campo integral',value:'VALOR DE ORIGEM',
        link:'https://docs.google.com/document/d/falso/edit?token=ficticio',comment:{text:'COMENTÁRIO SELECIONADO',author:'Autor fictício'}}]},
      {studentId:dataset.students[1].id,sheet:'Turma demo',row:3,fields:[{cell:'C3',label:'Outro estudante',value:'NUNCA CRUZAR',link:''}]},
    ];
    dataset.sourceResources=[{studentId:null,sheet:'Turma demo',row:2,fields:[{cell:'D2',label:'Isolado',value:'QUARENTENA',link:''}]}];
    const args={dataset,student,role:'coordenacao' as const,audience:'source' as const,period:noRange};
    expect(()=>buildMeetingReport({...args,hostname:'mentoria-five-tau.vercel.app'})).toThrow();
    expect(()=>buildMeetingReport({...args,hostname:'127.0.0.1',role:'mentor'})).toThrow();
    const pdfModel=JSON.stringify(buildMeetingReport({...args,hostname:'127.0.0.1'}));
    expect(pdfModel).toContain('VALOR DE ORIGEM');
    expect(pdfModel).toContain('COMENTÁRIO SELECIONADO');
    expect(pdfModel).not.toContain('NUNCA CRUZAR');
    expect(pdfModel).not.toContain('QUARENTENA');
    expect(pdfModel).not.toContain('token=');
    expect(JSON.stringify(buildMeetingReport({...args,audience:'staff'}))).not.toContain('VALOR DE ORIGEM');
  });

  test('PDF pagina texto longo e ZIP separa por turma sem colisão de nomes',async()=>{
    const {dataset,student}=fixture();
    const other={...dataset.students[1],fullName:student.fullName};
    dataset.students[1]=other;
    const transferred=dataset.students[2];
    transferred.status='transferido';
    expect(selectBatchStudents(dataset.students,{scope:'class',classCode:'2MIN1'}).map(s=>s.id)).toEqual([other.id]);
    expect(selectBatchStudents(dataset.students,{scope:'selected',studentIds:[transferred.id,other.id,other.id]})).toHaveLength(2);
    const report=buildMeetingReport({dataset,student,role:'coordenacao',audience:'staff',period:noRange});
    report.sections[0].rows.push({label:'Linha longa',detail:'Anotação pedagógica. '.repeat(800)+' fim Ω'});
    const pdf=await PDFDocument.load(await renderMeetingPdf(report));
    expect(pdf.getPageCount()).toBeGreaterThan(2);
    const zip=unzipSync(await renderMeetingZip([student,other].map(s=>({
      folder:s.classCode,report:buildMeetingReport({dataset,student:s,role:'coordenacao',audience:'staff',period:noRange}),
    }))));
    expect(Object.keys(zip)).toEqual(['Mentoria360/1min1/001-lia-horizonte.pdf','Mentoria360/2min1/002-lia-horizonte.pdf']);
    for(const pdfBytes of Object.values(zip)) expect((await PDFDocument.load(pdfBytes)).getPageCount()).toBeGreaterThan(0);
  });
});
