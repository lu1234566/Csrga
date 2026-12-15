import { describe, expect, test } from 'bun:test';
import { canEditCollege, isValidSat, satGap, studentSat, updateStudentSat } from './collegeCounseling';

describe('College Counseling',()=>{
  test('validates total SAT scores and distinguishes missing scores',()=>{
    for(const score of ['','400','1200','1600']) expect(isValidSat(score)).toBe(true);
    for(const score of ['0','399','1601','1255','1e3','-500',' 1200','1200.5']) expect(isValidSat(score)).toBe(false);
    expect(satGap('1450','1330')).toBe(120);
    expect(satGap('1300','1400')).toBe(-100);
    expect(satGap('','1400')).toBeNull();
  });
  test('one SAT per student and year, editable only by mentor or coordination',()=>{
    expect(canEditCollege('mentor')).toBe(true);
    expect(canEditCollege('professor')).toBe(false);
    let entries=updateStudentSat([], 'fictitious-a',2026,'1300','mentor');
    entries=updateStudentSat(entries,'fictitious-a',2026,'1400','coordenacao');
    entries=updateStudentSat(entries,'fictitious-a',2027,'1500','mentor');
    entries=updateStudentSat(entries,'fictitious-b',2026,'1200','mentor');
    expect(entries).toHaveLength(3);
    expect(studentSat(entries,'fictitious-a',2026)).toBe('1400');
    expect(studentSat(entries,'fictitious-a',2027)).toBe('1500');
    expect(updateStudentSat(entries,'fictitious-a',2026,'1600','professor')).toBe(entries);
    expect(updateStudentSat(entries,'fictitious-a',2026,'undefined','mentor')).toBe(entries);
    entries=updateStudentSat(entries,'fictitious-a',2026,'','mentor');
    expect(studentSat(entries,'fictitious-a',2026)).toBe('');
    expect(studentSat(entries,'fictitious-b',2026)).toBe('1200');
  });
});
