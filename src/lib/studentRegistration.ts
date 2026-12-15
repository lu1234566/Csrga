import type { ClassCode, HubDataset, Student, StaffRole } from '../types/pedagogical';
export const CLASS_CODES: ClassCode[]=['1MIN1','2MIN1','2MIN2','3MIN1','SEM_TURMA'];
export const STUDENT_HEADERS=['Nome completo','RA','E-mail institucional','Turma','Ano letivo','Etapa','Status','Áreas de interesse','Clubs','Olimpíadas'] as const;
export type StudentInput={name:string;ra:string;email:string;classCode:string;year:string;stage:string;status:string;interests:string;clubs:string;olympiads:string};
export type StudentRow={line:number;input:StudentInput};
export const blankStudent=(year:string, classCode:string=''):StudentInput=>({name:'',ra:'',email:'',classCode,year,stage:'',status:'ativo',interests:'',clubs:'',olympiads:''});
const normalize=(s:string)=>s.trim().normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/\s+/g,' ');
const list=(s:string)=>[...new Set(s.split('|').map(v=>v.trim()).filter(Boolean))];
export function canRegisterStudents(role:StaffRole){return role==='coordenacao';}
export function validateStudentRows(rows:StudentRow[], existing:Student[], source:'manual'|'batch'){
  const ras=new Set(existing.map(s=>s.raCode.trim().toUpperCase()).filter(Boolean));
  const emails=new Set(existing.map(s=>s.institutionalEmail.trim().toLowerCase()).filter(Boolean));
  const names=new Set(existing.map(s=>normalize(s.fullName)+'|'+s.classCode+'|'+s.academicYear));
  return rows.map(({line,input})=>{
    const errors:string[]=[];
    const name=input.name.trim().replace(/\s+/g,' '),ra=input.ra.trim().toUpperCase(),email=input.email.trim().toLowerCase();
    const cls=input.classCode.trim().toUpperCase().replace(/^SEM TURMA$/,'SEM_TURMA') as ClassCode;
    const year=Number(input.year.trim()), stage=input.stage.trim().toUpperCase()||(cls==='1MIN1'?'MYP':cls==='SEM_TURMA'?'':'DP');
    const status=normalize(input.status)||'ativo';
    if(name.length<2||name.length>140||/^[=+@-]/.test(name))errors.push('Nome completo inválido.');
    if(!/^[A-Z0-9-]{4,24}$/.test(ra))errors.push('RA: 4 a 24 letras, números ou hífens.');
    if(email&&(email.length>160||!/^[-\w.!#$%&'*+/=?^_`{|}~]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email)))errors.push('E-mail inválido.');
    if(!CLASS_CODES.includes(cls))errors.push('Turma inválida.');
    if(!/^\d{4}$/.test(input.year.trim())||year<2024||year>2035)errors.push('Ano letivo: 2024 a 2035.');
    if(!['MYP','DP'].includes(stage)||cls==='1MIN1'&&stage!=='MYP'||cls!=='1MIN1'&&cls!=='SEM_TURMA'&&stage!=='DP')errors.push('Etapa incompatível com a turma (MYP/DP).');
    if(!['ativo','transferido'].includes(status))errors.push('Status inválido.');
    const interests=list(input.interests),clubs=list(input.clubs),olympiads=list(input.olympiads);
    if([interests,clubs,olympiads].some(items=>items.length>10||items.some(i=>i.length>100)))errors.push('Máximo de 10 itens por campo, com até 100 caracteres cada.');
    const key=normalize(name)+'|'+cls+'|'+year;
    if(ra&&ras.has(ra))errors.push('RA já cadastrado ou repetido no lote.');
    if(email&&emails.has(email))errors.push('E-mail já cadastrado ou repetido no lote.');
    if(name&&names.has(key))errors.push('Mesmo nome, turma e ano já encontrado. Confira homônimos antes de cadastrar.');
    if(ra)ras.add(ra);if(email)emails.add(email);if(name)names.add(key);
    const student: Omit<Student,'id'>={fullName:name,raCode:ra,institutionalEmail:email,classCode:cls,academicYear:year,programStage:stage as Student['programStage'],status:status as Student['status'],areasOfInterest:interests,clubs,olympiads,hasPei:false,hasDietaryAlert:false,hasCareAlert:false,councilAlert:false,councilSummary:'',hasMailtoInSource:false,registrationSource:source};
    return {line,input,errors,student};
  });
}
export function addStudentRows(dataset:HubDataset,rows:StudentRow[],source:'manual'|'batch',role:StaffRole):HubDataset{
  if(!canRegisterStudents(role)||!rows.length||rows.length>500)throw new Error('Cadastro não autorizado ou quantidade inválida.');
  const checked=validateStudentRows(rows,dataset.students,source);
  if(checked.some(r=>r.errors.length))throw new Error('Existem pendências; nenhum aluno foi cadastrado.');
  const students=[...dataset.students,...checked.map(r=>({...r.student,id:'student_'+crypto.randomUUID()}))];
  const classes=[...dataset.classes];
  for(const code of CLASS_CODES)if(students.some(s=>s.classCode===code)&&!classes.some(c=>c.code===code)){
    classes.push({id:code,code,label:code==='SEM_TURMA'?'Sem turma':code,programStage:code==='1MIN1'?'MYP':'DP',leadMentor:'',studentCount:0,legacyDocsCount:0});
  }
  return {...dataset,students,classes:classes.map(c=>({...c,studentCount:students.filter(s=>s.classCode===c.code).length}))};
}
export function parseCsv(text:string):string[][]{
  text=text.replace(/^\uFEFF/,'');
  const delimiter=text.split(/\r?\n/,1)[0].includes(';')?';':',';
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
  const endCell=()=>{row.push(cell);cell='';closed=false;};
  const endRow=()=>{endCell();rows.push(row);row=[];if(rows.length>600)throw Error('Limite de 500 estudantes por lote.');};
  for(let i=0;i<text.length;i++){const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
    if(c===delimiter){endCell();continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
    if(closed)throw Error('CSV inválido: aspas mal posicionadas.');
    if(c==='"'){if(cell)throw Error('CSV inválido: aspas mal posicionadas.');quoted=true;}else cell+=c;
  }
  if(quoted)throw Error('CSV inválido: aspas não fechadas.');if(cell||row.length||closed)endRow();return rows;
}
export function rowsFromGrid(grid:string[][]):StudentRow[]{
  const headers=STUDENT_HEADERS.map(normalize);
  const headerRow=grid.findIndex((row,i)=>i<10&&headers.every(h=>row.map(v=>normalize(v||'')).includes(h)));
  if(headerRow<0)throw Error('Cabeçalhos inválidos. Use o modelo de importação.');
  const header=grid[headerRow].map(v=>normalize(v||''));
  if(headers.some(h=>header.filter(v=>v===h).length!==1))throw Error('Cabeçalhos duplicados.');
  const at=(row:string[],i:number)=>row[header.indexOf(headers[i])]||'';
  const rows=grid.slice(headerRow+1).map((row,index)=>({line:headerRow+index+2,input:{name:at(row,0),ra:at(row,1),email:at(row,2),classCode:at(row,3),year:at(row,4),stage:at(row,5),status:at(row,6),interests:at(row,7),clubs:at(row,8),olympiads:at(row,9)}})).filter(r=>Object.values(r.input).some(v=>v.trim()));
  if(!rows.length)throw Error('Nenhuma linha de estudante preenchida.');
  if(rows.length>500)throw Error('Limite de 500 estudantes por lote.');
  return rows;
}
