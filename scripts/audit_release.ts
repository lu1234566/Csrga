/** Read-only source file audit; prints only aggregate counts. No PDF or personal data is written. */
import {readFile} from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import {validatePrivateDataset} from '../src/lib/privateImport';
import {auditBase} from '../src/lib/baseAudit';
import {historicalCandidates} from '../src/lib/historicalReview';
import {buildMeetingReport,type ReportAudience} from '../src/lib/meetingReport';
import {renderMeetingPdf} from '../src/lib/meetingReportFiles';
const file=process.argv[2];if(!file)throw new Error('Informe o arquivo privado original (não inclua no Git).');
const d=validatePrivateDataset(JSON.parse(await readFile(file,'utf8')).dataset);
const counts= auditBase(d);
const candidates=historicalCandidates(d);
const modes:ReportAudience[]=['family','staff','source'];
const results=Object.fromEntries(modes.map(m=>[m,{pdfs:0,pages:0,minPages:Infinity,maxPages:0}]));
for(const student of d.students){
 for(const audience of modes){
  const report=buildMeetingReport({dataset:d,student,role:'coordenacao',audience,period:{from:'',to:''},hostname:'localhost'});
  const pdf=await PDFDocument.load(await renderMeetingPdf(report)),pages=pdf.getPageCount();
  if(!pages)throw new Error('Falha na geração de um PDF.');
  const r=results[audience];r.pdfs++;r.pages+=pages;r.minPages=Math.min(r.minPages,pages);r.maxPages=Math.max(r.maxPages,pages);
 }
}
console.log(JSON.stringify({counts,projects:candidates.filter(c=>c.kind==='project').length,documents:candidates.filter(c=>c.kind==='document').length,reports:results},null,2));
