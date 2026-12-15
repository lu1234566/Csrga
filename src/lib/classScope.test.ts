import { describe, expect, test } from 'bun:test';
import { generateSeedDataset2026 } from '../data/seed2026';
import { scopeDataset } from './classScope';

describe('contexto de turma',()=>{
  test('restringe as coleções relacionadas pelo estudante e preserva a base original',()=>{
    const original=generateSeedDataset2026();
    const selected=scopeDataset(original,'2MIN1');
    const ids=new Set(selected.students.map(s=>s.id));
    expect(ids.size).toBeGreaterThan(0);
    expect(selected.students.every(s=>s.classCode==='2MIN1')).toBe(true);
    for(const rows of [selected.milestones,selected.supportPlans,selected.timelineRecords,selected.alerts,selected.legacyLinks]){
      expect(rows.every(row=>ids.has(row.studentId))).toBe(true);
    }
    expect(Object.keys(selected.peiRecords).every(id=>ids.has(id))).toBe(true);
    expect(original.students.length).toBeGreaterThan(selected.students.length);
    expect(scopeDataset(original,'ALL')).toBe(original);
  });
});
