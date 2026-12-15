import { PDFDocument, StandardFonts, rgb, PageSizes, type PDFFont } from 'pdf-lib';
import { zipSync } from 'fflate';
import type { MeetingReport } from './meetingReport';

const ink = rgb(.09,.23,.20);
const soft = rgb(.31,.38,.35);
const lineColor = rgb(.82,.84,.80);
const margin = 44;
const [width,height] = PageSizes.A4;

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
  const [plain,bold,serif]=await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold),doc.embedFont(StandardFonts.TimesRoman)]);
  let page = doc.addPage(PageSizes.A4);
  let y = height-margin;
  function header() {
    page.drawText('MENTORIA360  /  COLÉGIO POSITIVO INTERNACIONAL',{x:margin,y,size:9,font:bold,color:ink});
    y-=17;
    page.drawText(report.mode,{x:margin,y,size:8.4,font:plain,color:soft});
    y-=11;
    page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:lineColor,thickness:1});
    y-=22;
    if(doc.getPageCount()>1){
      const nameLines=wrap(report.name,bold,11,width-margin*2);
      for(const nameLine of nameLines){page.drawText(nameLine,{x:margin,y,size:11,font:bold,color:ink});y-=15;}
      y-=5;
    }
  }
  function room(required:number) {
    if(y-required >= 52) return;
    page=doc.addPage(PageSizes.A4);y=height-margin;header();
  }
  function text(value:string,font=plain,size=10.5,color=ink,after=3) {
    const leading=size*1.33;
    for(const chunk of wrap(value,font,size,width-margin*2)){
      room(leading);
      if(chunk) page.drawText(chunk,{x:margin,y,size,font,color});
      y-=leading;
    }
    y-=after;
  }
  header();
  text(report.title,bold,12);
  text(report.name,serif,26,ink,6);
  text(report.subtitle,plain,11,soft);
  text(`Emissão: ${report.issued}  |  Histórico: ${report.period}`,plain,9,soft,14);
  for(const section of report.sections){
    if(section.title==='Para registrar durante a reunião'){
      room(185);
      text(section.title,bold,12,ink,8);
      for(const row of section.rows){
        text(row.label,bold,10.5,ink,3);
        for(let i=0;i<2;i++){
          y-=12;
          page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:lineColor,thickness:.6});
        }
        y-=10;
      }
      continue;
    }
    room(58); text(section.title,bold,12,ink,6);
    if(!section.rows.length) text(section.empty??'Não informado.',plain,10,soft,8);
    for(const row of section.rows){
      room(30);text(row.label,bold,10.5,ink,3);
      if(row.detail) text(row.detail,plain,10.3,soft,6);
    }
    y-=8;
  }
  const pages=doc.getPages();
  for(const [i,p] of pages.entries()){
    p.drawLine({start:{x:margin,y:38},end:{x:width-margin,y:38},color:lineColor,thickness:1});
    p.drawText('Conferir conteúdo e destinatário antes de compartilhar.',{x:margin,y:24,size:8,font:plain,color:soft});
    p.drawText(`${i+1} / ${pages.length}`,{x:width-margin-30,y:24,size:8,font:plain,color:soft});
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
  return zipSync(files,{level:0});
}

export function downloadReport(bytes: Uint8Array, name:string, mime:string) {
  const data=new Uint8Array(bytes.length);
  data.set(bytes);
  const url = URL.createObjectURL(new Blob([data.buffer],{type:mime}));
  const a=document.createElement('a');
  a.href=url; a.download=name;document.body.append(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}
