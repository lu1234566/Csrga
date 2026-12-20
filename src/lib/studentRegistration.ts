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
    if(ra&&!/^[A-Z0-9-]{4,24}$/.test(ra))errors.push('RA: 4 a 24 letras, números ou hífens.');
    if(email&&(email.length>160||!/^[-\w.!#$%&'*+/=?^_`{|}~]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email)))errors.push('E-mail inválido.');
    if(!CLASS_CODES.includes(cls))errors.push('Turma inválida.');
    if(!/^\d{4}$/.test(input.year.trim())||year<2024||year>2035)errors.push('Ano letivo: 2024 a 2035.');
    if(!['MYP','DP'].includes(stage)||cls==='1MIN1'&&stage!=='MYP'||cls!=='1MIN1'&&cls!=='SEM_TURMA'&&stage!=='DP')errors.push('Etapa incompatível com a turma (MYP/DP).');
    if(!['ativo','transferido'].includes(status))errors.push('Status inválido.');
    const interests=list(input.interests),clubs=list(input.clubs),olympiads=list(input.olympiads);
    if([interests,clubs,olympiads].some(items=>items.length>10||items.some(i=>i.length>200)))errors.push('Máximo de 10 itens por campo, com até 200 caracteres cada.');
    const key=normalize(name)+'|'+cls+'|'+year;
    if(ra&&ras.has(ra))errors.push('RA já cadastrado ou repetido no lote.');
    if(email&&emails.has(email))errors.push('E-mail já cadastrado ou repetido no lote.');
    if(name&&names.has(key))errors.push('Mesmo nome, turma e ano já encontrado. Confira homônimos antes de cadastrar.');
    if(ra)ras.add(ra);if(email)emails.add(email);if(name)names.add(key);
    const student: Omit<Student,'id'>={fullName:name,raCode:ra,institutionalEmail:email,classCode:cls,academicYear:year,programStage:stage as Student['programStage'],status:status as Student['status'],areasOfInterest:interests,clubs,olympiads,hasPei:false,hasDietaryAlert:false,hasCareAlert:false,councilAlert:false,councilSummary:'',hasMailtoInSource:false,registrationSource:source};
    return {line,input,errors,student};
  });
}
/** Replaces the student list and keeps the class list and its counters in step with it. */
function withStudents(dataset:HubDataset,students:Student[]):HubDataset{
  const classes=[...dataset.classes];
  for(const code of CLASS_CODES)if(students.some(s=>s.classCode===code)&&!classes.some(c=>c.code===code)){
    classes.push({id:code,code,label:code==='SEM_TURMA'?'Sem turma':code,programStage:code==='1MIN1'?'MYP':'DP',leadMentor:'',studentCount:0,legacyDocsCount:0});
  }
  return {...dataset,students,classes:classes.map(c=>({...c,studentCount:students.filter(s=>s.classCode===c.code).length}))};
}
export function addStudentRows(dataset:HubDataset,rows:StudentRow[],source:'manual'|'batch',role:StaffRole):HubDataset{
  if(!canRegisterStudents(role)||!rows.length||rows.length>500)throw new Error('Cadastro não autorizado ou quantidade inválida.');
  const checked=validateStudentRows(rows,dataset.students,source);
  if(checked.some(r=>r.errors.length))throw new Error('Existem pendências; nenhum aluno foi cadastrado.');
  return withStudents(dataset,[...dataset.students,...checked.map(r=>({...r.student,id:'student_'+crypto.randomUUID()}))]);
}

/** The form values for an existing student, for editing. */
export function studentToInput(s:Student):StudentInput{
  return {name:s.fullName,ra:s.raCode,email:s.institutionalEmail,classCode:s.classCode,year:String(s.academicYear),stage:s.programStage,status:s.status,
    interests:s.areasOfInterest.join(' | '),clubs:s.clubs.join(' | '),olympiads:s.olympiads.join(' | ')};
}
/**
 * The values to save from an edit form: the student as it is now, plus only the fields the person changed since
 * the form was opened. Without this, saving a form opened earlier would undo what another coordinator changed in
 * the meantime. Class and stage go together, because the form sets the stage from the class.
 */
export function mergeStudentEdit(current:Student,opened:StudentInput,draft:StudentInput):StudentInput{
  const merged=studentToInput(current);
  for(const key of Object.keys(draft) as (keyof StudentInput)[])if(draft[key]!==opened[key])merged[key]=draft[key];
  if(draft.classCode!==opened.classCode||draft.stage!==opened.stage){merged.classCode=draft.classCode;merged.stage=draft.stage;}
  return merged;
}
const FIELD_LABELS:[keyof Student,string][]=[['fullName','nome'],['raCode','RA'],['institutionalEmail','e-mail'],['classCode','turma'],['academicYear','ano letivo'],
  ['programStage','etapa'],['status','situação'],['areasOfInterest','interesses'],['clubs','clubs'],['olympiads','olimpíadas']];
/** Names of the registration fields that differ between two versions of a student. */
export function studentChanges(before:Student,after:Student):string[]{
  return FIELD_LABELS.filter(([key])=>JSON.stringify(before[key])!==JSON.stringify(after[key])).map(([,label])=>label);
}
/**
 * Edits the registration fields of one student. Everything else on the student (alerts, PEI flags, council
 * summary) is kept. When the class changes, the student's current projects, support plans, alerts and
 * document links follow it; timeline records keep the class they were written in.
 */
export function updateStudent(dataset:HubDataset,id:string,input:StudentInput,role:StaffRole):HubDataset{
  if(!canRegisterStudents(role))throw new Error('Edição não autorizada neste perfil.');
  const current=dataset.students.find(s=>s.id===id);
  if(!current)throw new Error('Estudante não encontrado na base aberta.');
  const [checked]=validateStudentRows([{line:1,input}],dataset.students.filter(s=>s.id!==id),current.registrationSource??'manual');
  if(checked.errors.length)throw new Error(checked.errors.join(' '));
  const {fullName,raCode,institutionalEmail,classCode,academicYear,programStage,status,areasOfInterest,clubs,olympiads}=checked.student;
  const updated:Student={...current,fullName,raCode,institutionalEmail,classCode,academicYear,programStage,status,areasOfInterest,clubs,olympiads};
  const follow=<T extends {studentId:string;classCode:ClassCode}>(rows:T[])=>updated.classCode===current.classCode?rows:rows.map(r=>r.studentId===id?{...r,classCode:updated.classCode}:r);
  return withStudents({...dataset,milestones:follow(dataset.milestones),supportPlans:follow(dataset.supportPlans),alerts:follow(dataset.alerts),legacyLinks:follow(dataset.legacyLinks)},
    dataset.students.map(s=>s.id===id?updated:s));
}
/** True when anything in the base points at this student, so removing it would orphan history. */
export function studentHasHistory(dataset:HubDataset,id:string,entries:ReadonlyArray<{studentId:string}>=[]):boolean{
  const has=(rows?:ReadonlyArray<{studentId?:string|null}>)=>Boolean(rows?.some(r=>r.studentId===id));
  return has(dataset.milestones)||has(dataset.supportPlans)||has(dataset.timelineRecords)||has(dataset.alerts)||has(dataset.legacyLinks)
    ||has(dataset.documentSnapshots)||has(dataset.sourceRows)||has(dataset.sourceResources)||Boolean(dataset.peiRecords[id])||has(entries);
}
/** Removes a registration made by mistake. Only a student with no history at all can be removed. */
export function removeStudent(dataset:HubDataset,id:string,role:StaffRole,entries:ReadonlyArray<{studentId:string}>=[]):HubDataset{
  if(!canRegisterStudents(role))throw new Error('Exclusão não autorizada neste perfil.');
  if(!dataset.students.some(s=>s.id===id))throw new Error('Estudante não encontrado na base aberta.');
  if(studentHasHistory(dataset,id,entries))throw new Error('Este estudante já tem histórico. Para tirá-lo das listas, mude a situação para Transferido.');
  return withStudents(dataset,dataset.students.filter(s=>s.id!==id));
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
