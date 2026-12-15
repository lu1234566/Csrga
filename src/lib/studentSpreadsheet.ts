import { unzipSync, strFromU8 } from 'fflate';
import { parseCsv, rowsFromGrid, type StudentRow } from './studentRegistration';

const XML_LIMIT=12_000_000;
function xml(bytes:Uint8Array|undefined){
  if(!bytes)throw Error('Estrutura da planilha não encontrada.');
  const text=strFromU8(bytes);
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('XML não permitido.');
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('XML inválido.');
  return doc;
}
const items=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS('*',name));
export function parseStudentXlsx(bytes:Uint8Array):StudentRow[]{
  let size=0;
  const files=unzipSync(bytes,{filter:file=>{
    if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(file.name))return false;
    size+=file.originalSize;if(size>XML_LIMIT)throw Error('Planilha descompactada acima do limite.');return true;
  }});
  const book=xml(files['xl/workbook.xml']),rels=xml(files['xl/_rels/workbook.xml.rels']);
  const sheet=items(book,'sheet').find(el=>el.getAttribute('name')==='Estudantes');
  if(!sheet)throw Error('A aba Estudantes não foi encontrada. Use o modelo.');
  const relId=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const rel=items(rels,'Relationship').find(el=>el.getAttribute('Id')===relId);
  const target=rel?.getAttribute('Target')||'';
  const path=target.startsWith('/xl/')?target.slice(1):'xl/'+target;
  if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(path)||rel?.getAttribute('TargetMode')==='External')throw Error('Aba de estudantes inválida.');
  const strings=files['xl/sharedStrings.xml']?items(xml(files['xl/sharedStrings.xml']),'si').map(si=>items(si,'t').map(t=>t.textContent||'').join('')):[];
  const grid:string[][]=[];
  for(const row of items(xml(files[path]),'row')){
    const index=Number(row.getAttribute('r'))-1;
    if(!Number.isInteger(index)||index<0||index>600)throw Error('Limite de linhas excedido.');
    const cells:string[]=[];
    for(const cell of items(row,'c')){
      const address=cell.getAttribute('r')||'',match=/^([A-Z]{1,2})\d+$/.exec(address);
      if(!match)throw Error('Endereço de célula inválido.');
      let col=0;for(const ch of match[1])col=col*26+ch.charCodeAt(0)-64;col--;
      const v=items(cell,'v')[0]?.textContent||'',kind=cell.getAttribute('t');
      if(items(cell,'f').length)throw Error('Fórmulas não são permitidas no cadastro. Cole apenas valores.');
      if(kind==='e')throw Error('A planilha contém célula com erro.');
      const value=kind==='s'?strings[Number(v)]:kind==='inlineStr'?items(cell,'t').map(t=>t.textContent||'').join(''):v;
      if(value===undefined)throw Error('Texto da planilha inválido.');
      if(col>40){if(value)throw Error('Colunas extras não suportadas.');continue;}
      cells[col]=value;
    }
    grid[index]=Array.from({length:cells.length},(_,i)=>cells[i]||'');
  }
  return rowsFromGrid(Array.from({length:grid.length},(_,i)=>grid[i]||[]));
}
export async function readStudentSpreadsheet(file:File):Promise<StudentRow[]>{
  if(file.size>2_000_000)throw Error('Arquivo acima de 2 MB.');
  if(/\.csv$/i.test(file.name))return rowsFromGrid(parseCsv(await file.text()));
  if(/\.xlsx$/i.test(file.name))return parseStudentXlsx(new Uint8Array(await file.arrayBuffer()));
  throw Error('Use arquivos .xlsx ou .csv.');
}
