import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSeedDataset2026 } from './seed2026';

test('2026 seed dataset matches exact school diagnostic counts (93 students, 4 classes, 426 legacy Docs)', () => {
  const data = generateSeedDataset2026();

  assert.equal(data.students.length, 93);
  assert.equal(data.students.filter((s) => s.classCode === '1MIN1').length, 26);
  assert.equal(
    data.students.filter((s) => s.classCode === '2MIN1' || s.classCode === '2MIN2').length,
    44
  );
  assert.equal(data.students.filter((s) => s.classCode === '3MIN1').length, 23);

  // 92 mailto: links extracted, 1 flagged for manual reconciliation
  assert.equal(data.students.filter((s) => s.hasMailtoInSource).length, 92);

  // Exact 426 Google Docs legacy links: 104 (1MIN1) + 205 (2MIN1/2MIN2) + 117 (3MIN1)
  assert.equal(data.legacyLinks.length, 426);
  assert.equal(data.legacyLinks.filter((l) => l.classCode === '1MIN1').length, 104);
  assert.equal(
    data.legacyLinks.filter((l) => l.classCode === '2MIN1' || l.classCode === '2MIN2').length,
    205
  );
  assert.equal(data.legacyLinks.filter((l) => l.classCode === '3MIN1').length, 117);
});

test('Program stage milestones assign Personal Project to MYP (1MIN1) and CAS + EE to DP (2MIN/3MIN)', () => {
  const data = generateSeedDataset2026();
  const mypStudent = data.students.find((s) => s.classCode === '1MIN1')!;
  const dpStudent = data.students.find((s) => s.classCode === '3MIN1')!;

  const mypMilestones = data.milestones.filter((m) => m.studentId === mypStudent.id);
  assert.equal(mypMilestones.length, 1);
  assert.equal(mypMilestones[0].type, 'personal_project');

  const dpMilestones = data.milestones.filter((m) => m.studentId === dpStudent.id);
  const dpTypes = dpMilestones.map((m) => m.type).sort();
  assert.deepEqual(dpTypes, ['cas', 'extended_essay']);
});
