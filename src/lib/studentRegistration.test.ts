import { expect, test } from 'bun:test';
import { addStudentRows, blankStudent, parseCsv, rowsFromGrid, STUDENT_HEADERS,validateStudentRows } from './studentRegistration';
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
