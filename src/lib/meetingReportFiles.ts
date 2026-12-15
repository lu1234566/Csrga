import { PDFDocument, StandardFonts, rgb, PageSizes, type PDFFont } from 'pdf-lib';
import { zipSync } from 'fflate';
import { reportLogoJpeg } from './reportBrand';
import type { MeetingReport } from './meetingReport';

const ink = rgb(.09,.21,.34);
const soft = rgb(.28,.34,.41);
const lineColor = rgb(.84,.88,.91);
const pale = rgb(.94,.96,.98);
const accent = rgb(.91,.43,.12);
const margin = 43;
const [width,height] = PageSizes.A4;
const bodyWidth=width-margin*2;

function safeText(value: string, font: PDFFont) {
  const available = new Set(font.getCharacterSet());
  return Array.from(value.normalize('NFC')).map(char=>available.has(char.codePointAt(0)!)||char==='\n'?char:
    /\s/u.test(char)?' ':`[U+${char.codePointAt(0)!.toString(16).toUpperCase()}]`).join('');
}
function wrap(value:string, font: PDFFont, size: number, max:number) {
  const lines: string[] = [];
  for (const segment of safeText(value, font).split('\n')) {
    let buffer = '';
    for (const word of segment.trim().split(/\s+/)) {
      if (font.widthOfTextAtSize(word,size)>max) {
        if(buffer) lines.push(buffer);
        buffer='';
        for(const char of word) {
          if(buffer && font.widthOfTextAtSize(buffer+char,size)>max) { lines.push(buffer); buffer=''; }
          buffer+=char;
        }
        continue;
      }
      const next = buffer ? buffer+' '+word : word;
      if(buffer && font.widthOfTextAtSize(next,size)>max) { lines.push(buffer); buffer=word; }
      else buffer=next;
    }
    lines.push(buffer);
  }
  return lines;
}

export async function renderMeetingPdf(report: MeetingReport) {
  const doc = await PDFDocument.create();
  doc.setTitle(report.title);
  doc.setCreator('Mentoria360');
  doc.setLanguage('pt-BR');
  const [plain,bold,logo]=await Promise.all([doc.embedFont(StandardFonts.Helvetica),doc.embedFont(StandardFonts.HelveticaBold),doc.embedJpg(reportLogoJpeg)]);
  let page = doc.addPage(PageSizes.A4);
  let y = height-margin;
  function header() {
    const scale=logo.scaleToFit(64,64);
    page.drawImage(logo,{x:margin,y:y-64,width:scale.width,height:scale.height});
    const x=margin+75;
    page.drawText('COLÉGIO POSITIVO INTERNACIONAL',{x,y:y-13,size:11,font:bold,color:ink});
    page.drawText('MENTORIA360  |  ACOMPANHAMENTO PEDAGÓGICO',{x,y:y-28,size:8.2,font:plain,color:soft});
    page.drawRectangle({x:width-margin-35,y:y-43,width:35,height:3,color:accent});
    y-=70;
    page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:lineColor,thickness:1});
    y-=19;
    if(doc.getPageCount()>1) {
      for(const l of wrap(report.name,bold,10.5,bodyWidth)){page.drawText(l,{x:margin,y,size:10.5,font:bold,color:ink});y-=14;}
      page.drawText('Continuação do relatório',{x:margin,y,size:8,font:plain,color:soft});
      y-=19;
    }
  }
  function room(required:number) {
    if(y-required>=64)return;
    page=doc.addPage(PageSizes.A4);y=height-margin;header();
  }
  function text(value:string,font=plain,size=10.5,color=ink,after=3,indent=0) {
    const leading=size*1.40;
    for(const chunk of wrap(value,font,size,bodyWidth-indent)){
      room(leading);
      if(chunk)page.drawText(chunk,{x:margin+indent,y,size,font,color});
      y-=leading;
    }
    y-=after;
  }
  function sectionHeading(title:string) {
    const lines=wrap(title,bold,11.3,bodyWidth-23);
    const h=lines.length*15+12;
    room(h+36);
    page.drawRectangle({x:margin,y:y-h+9,width:bodyWidth,height:h,color:pale});
    page.drawRectangle({x:margin,y:y-h+9,width:3,height:h,color:accent});
    for(const l of lines){page.drawText(l,{x:margin+12,y:y-4,size:11.3,font:bold,color:ink});y-=15;}
    y-=19;
  }
  function ruledField(label:string,lines=2) {
    room(16+lines*19+8);
    text(label,bold,10,ink,3);
    for(let i=0;i<lines;i++){y-=16;page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:lineColor,thickness:.7});y-=3;}
    y-=10;
  }
  header();
  text(report.mode,plain,8.7,soft,6);
  text(report.title,bold,14,ink,4);
  text(report.name,bold,22,ink,5);
  text(report.subtitle,plain,10.5,soft,5);
  text(`Emissão: ${report.issued}  |  Histórico: ${report.period}`,plain,9,soft,10);
  for(const section of report.sections){
    if(section.title==='Para registrar durante a reunião'){
      room(140);
      sectionHeading(section.title);
      for(const row of section.rows)ruledField(row.label,3);
      continue;
    }
    sectionHeading(section.title);
    if(!section.rows.length)text(section.empty??'Não informado.',plain,10,soft,4,12);
    for(const row of section.rows){
      const labelLines=wrap(row.label,bold,10.5,bodyWidth-12).length;
      room(Math.min(100,labelLines*15+30));
      text(row.label,bold,10.5,ink,2,12);
      if(row.detail)text(row.detail,plain,10.3,soft,7,12);
      else y-=4;
    }
    y-=6;
  }
  room(125);
  sectionHeading('Assinaturas e ciência');
  text('Data da reunião: ____ / ____ / ________',plain,10.5,ink,18);
  const half=(bodyWidth-24)/2;
  const roles=report.title.includes('família')?['Responsável pelo estudante','Representante da escola']:['Responsável pelo acompanhamento','Coordenação / orientação'];
  for(const [i,label] of roles.entries()){
    const x=margin+i*(half+24);
    page.drawLine({start:{x,y:y-16},end:{x:x+half,y:y-16},color:soft,thickness:.8});
    page.drawText(label,{x,y:y-30,size:9,font:plain,color:ink});
  }
  const pages=doc.getPages();
  for(const [i,p] of pages.entries()){
    p.drawLine({start:{x:margin,y:44},end:{x:width-margin,y:44},color:lineColor,thickness:1});
    p.drawText('Documento de acompanhamento pedagógico. Confira antes de compartilhar.',{x:margin,y:28,size:8,font:plain,color:soft});
    p.drawText(`${i+1} / ${pages.length}`,{x:width-margin-26,y:28,size:8,font:plain,color:soft});
  }
  return doc.save();
}

export const safeReportFilePart = (value:string) => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,58)||'sem-identificacao';

export async function renderMeetingZip(items: { folder:string; report:MeetingReport }[], onProgress: (done:number)=>void = ()=>{}) {
  const files: Record<string,Uint8Array> = Object.create(null);
  for(const [index,item] of items.entries()){
    const name=`${String(index+1).padStart(3,'0')}-${safeReportFilePart(item.report.name)}.pdf`;
    files[`Mentoria360/${safeReportFilePart(item.folder)}/${name}`]=await renderMeetingPdf(item.report);
    onProgress(index+1);
    if(index%4===3) await new Promise(resolve=>setTimeout(resolve,0));
  }
  return zipSync(files,{level:1});
}

export function downloadReport(bytes: Uint8Array, name:string, mime:string) {
  const data=new Uint8Array(bytes.length);
  data.set(bytes);
  const url = URL.createObjectURL(new Blob([data.buffer],{type:mime}));
  const a=document.createElement('a');
  a.href=url; a.download=name;document.body.append(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}
