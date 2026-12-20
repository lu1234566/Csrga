import { expect, test } from 'bun:test';
import { addStudentRows, blankStudent, mergeStudentEdit, parseCsv, removeStudent, rowsFromGrid, STUDENT_HEADERS, studentChanges, studentHasHistory, studentToInput, updateStudent, validateStudentRows } from './studentRegistration';
import type { AcademicMilestone, TimelineRecord } from '../types/pedagogical';
import { syntheticPrivateBase } from './syntheticPrivateFixture';
import { validatePrivateDataset } from './privateImport';

const input={...blankStudent('2027','1MIN1'),name:'Estudante de Teste',ra:'000123',email:'teste@escola.invalid'};
test('individual and batch registration preserve source, counters and RA',()=>{
 const base=syntheticPrivateBase();
 const next=addStudentRows(base,[{line:1,input}], 'manual','coordenacao');
 expect(next.students.length).toBe(base.students.length+1);
 expect(next.students.at(-1)?.raCode).toBe('000123');
 expect(next.students.at(-1)?.programStage).toBe('MYP');
 expect(next.sourceInfo?.namedRows).toBe(base.sourceInfo?.namedRows);
 expect(validatePrivateDataset(next)).toBe(next);
 expect(next.classes.find(c=>c.code==='1MIN1')?.studentCount).toBe(next.students.filter(s=>s.classCode==='1MIN1').length);
 expect(()=>addStudentRows(next,[{line:1,input}],'batch','coordenacao')).toThrow();
 expect(()=>addStudentRows(base,[{line:1,input}],'manual','mentor')).toThrow();
 expect(()=>addStudentRows(base,[{line:1,input},{line:2,input}],'batch','coordenacao')).toThrow();
});
test('CSV preserves quoted delimiters, leading zero and validates multiple rows',()=>{
 const csv=STUDENT_HEADERS.join(';')+'\r\n"Teste; sobrenome";000123;teste@escola.invalid;1MIN1;2027;MYP;ativo;Math|Arts;;\r\n';
 const rows=rowsFromGrid(parseCsv(csv));
 expect(rows[0].input.name).toBe('Teste; sobrenome');
 expect(rows[0].input.ra).toBe('000123');
 expect(validateStudentRows(rows,[],'batch')[0].errors).toEqual([]);
 expect(validateStudentRows([{line:1,input:{...input,classCode:'SEM_TURMA'}}],[],'manual')[0].errors.length).toBeGreaterThan(0);
 expect(()=>parseCsv('"abc')).toThrow();
 expect(()=>rowsFromGrid([['nome','ra']])).toThrow();
});

test('RA is optional; a given RA still has to be well formed and unique',()=>{
 const base=syntheticPrivateBase();
 expect(validateStudentRows([{line:1,input:{...input,ra:''}}],base.students,'manual')[0].errors).toEqual([]);
 expect(validateStudentRows([{line:1,input:{...input,ra:'1'}}],base.students,'manual')[0].errors).toContain('RA: 4 a 24 letras, números ou hífens.');
 const next=addStudentRows(base,[{line:1,input:{...input,ra:''}},{line:2,input:{...input,ra:'',email:'',name:'Outra Pessoa de Teste'}}],'batch','coordenacao');
 expect(next.students.slice(-2).map(s=>s.raCode)).toEqual(['','']);
 expect(validatePrivateDataset(next)).toBe(next);
 // Without RA or e-mail, the same name in the same class and year is still caught.
 expect(validateStudentRows([{line:1,input:{...input,ra:'',email:''}}],next.students,'manual')[0].errors.join(' ')).toContain('Mesmo nome');
});

test('editing keeps the rest of the student, checks duplicates against others only, and moves current records with the class',()=>{
 const base=syntheticPrivateBase();
 const id='synthetic';
 const milestone={id:'m1',studentId:id,classCode:'SEM_TURMA',type:'Monografia',subjectArea:'',titleOrTopic:'',supervisorName:'',stageStatus:'nao_iniciado',nextDeadline:'',notes:''} as unknown as AcademicMilestone;
 const record={id:'t1',studentId:id,classCode:'SEM_TURMA',authorUid:'u',authorName:'A',category:'Conversa com Mentor',occurredAt:'2026-12-01',summary:'x',actionItems:'',followUpDate:'',followUpStatus:'nenhum',visibilityLevel:'geral'} as unknown as TimelineRecord;
 const withHistory={...base,students:[{...base.students[0],hasPei:true,councilSummary:'resumo'}],milestones:[milestone],timelineRecords:[record]};
 const unchanged=studentToInput(withHistory.students[0]);
 expect(validateStudentRows([{line:1,input:unchanged}],withHistory.students.filter(s=>s.id!==id),'manual')[0].errors).toEqual([]);
 const next=updateStudent(withHistory,id,{...unchanged,name:'Pessoa Fictícia Corrigida',classCode:'2MIN1',stage:'DP',status:'transferido',clubs:'Robótica | Debate'},'coordenacao');
 const after=next.students[0];
 expect(after.id).toBe(id);
 expect(after.fullName).toBe('Pessoa Fictícia Corrigida');
 expect(after.classCode).toBe('2MIN1');
 expect(after.status).toBe('transferido');
 expect(after.clubs).toEqual(['Robótica','Debate']);
 expect(after.hasPei).toBe(true);
 expect(after.councilSummary).toBe('resumo');
 expect(next.milestones[0].classCode).toBe('2MIN1');
 expect(next.timelineRecords[0].classCode).toBe('SEM_TURMA');
 expect(next.classes.find(c=>c.code==='2MIN1')?.studentCount).toBe(1);
 expect(next.classes.find(c=>c.code==='SEM_TURMA')?.studentCount).toBe(0);
 expect(studentChanges(withHistory.students[0],after)).toEqual(['nome','turma','situação','clubs']);
 expect(validatePrivateDataset(next)).toBe(next);
 expect(()=>updateStudent(withHistory,id,unchanged,'mentor')).toThrow();
 expect(()=>updateStudent(withHistory,'missing',unchanged,'coordenacao')).toThrow();
 const two=addStudentRows(withHistory,[{line:1,input}],'manual','coordenacao');
 expect(()=>updateStudent(two,id,{...unchanged,ra:input.ra},'coordenacao')).toThrow('RA já cadastrado');
});

test('saving an edit form opened earlier keeps what another person changed meanwhile',()=>{
 const base=syntheticPrivateBase();
 const opened=studentToInput(base.students[0]);
 // Bia moved the student to 1MIN1 after Ana opened the form; Ana only fixed the name.
 const byBia=updateStudent(base,'synthetic',{...opened,classCode:'1MIN1',stage:'MYP'},'coordenacao').students[0];
 const ana={...opened,name:'Nome Corrigido pela Ana'};
 const merged=mergeStudentEdit(byBia,opened,ana);
 expect([merged.name,merged.classCode,merged.stage]).toEqual(['Nome Corrigido pela Ana','1MIN1','MYP']);
 // Class and stage travel together: Ana's own class change wins whole, never half of each.
 const moved=mergeStudentEdit(byBia,opened,{...opened,classCode:'2MIN1',stage:'DP'});
 expect([moved.classCode,moved.stage,moved.name]).toEqual(['2MIN1','DP',byBia.fullName]);
 // Nothing changed in the form: nothing to save, and Bia's version stays.
 expect(mergeStudentEdit(byBia,opened,opened)).toEqual(studentToInput(byBia));
});

test('only a registration without any history can be removed',()=>{
 const base=syntheticPrivateBase();
 const next=addStudentRows(base,[{line:1,input}],'manual','coordenacao');
 const newId=next.students.at(-1)!.id;
 expect(studentHasHistory(next,newId)).toBe(false);
 expect(studentHasHistory(next,newId,[{studentId:newId}])).toBe(true);
 expect(()=>removeStudent(next,newId,'coordenacao',[{studentId:newId}])).toThrow('Transferido');
 expect(()=>removeStudent(next,newId,'mentor')).toThrow();
 const removed=removeStudent(next,newId,'coordenacao');
 expect(removed.students).toEqual(base.students);
 expect(removed.classes.find(c=>c.code==='1MIN1')?.studentCount).toBe(0);
 const withLink={...next,legacyLinks:[{id:'l1',studentId:newId,classCode:'1MIN1',category:'CAS',title:'',googleDocUrl:'https://docs.google.com/document/d/x/edit',migratedAt:''}]} as typeof next;
 expect(()=>removeStudent(withLink,newId,'coordenacao')).toThrow();
});

test('long free-text items from the original spreadsheets still pass when editing',()=>{
 const long='a'.repeat(160);
 expect(validateStudentRows([{line:1,input:{...input,clubs:long}}],[],'manual')[0].errors).toEqual([]);
 expect(validateStudentRows([{line:1,input:{...input,clubs:'a'.repeat(201)}}],[],'manual')[0].errors.length).toBe(1);
});
