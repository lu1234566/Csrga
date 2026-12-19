import { describe, expect, test } from 'bun:test';
import { generateSeedDataset2026 } from '../data/seed2026';
import { rebaseDemoDates } from './demoDates';

describe('demo dates', () => {
  test('keeps the distance between records and today', () => {
    const base = generateSeedDataset2026();
    const moved = rebaseDemoDates(base, '2026-12-19');
    const original = base.timelineRecords[0];
    const shifted = moved.timelineRecords.find(r => r.id === original.id)!;
    const gap = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
    expect(gap(original.occurredAt.slice(0, 10), '2026-05-20')).toBe(gap(shifted.occurredAt.slice(0, 10), '2026-12-19'));
    expect(moved.students.map(s => s.raCode)).toEqual(base.students.map(s => s.raCode));
    expect(moved.auditLogs[0].timestamp.slice(10)).toBe(base.auditLogs[0].timestamp.slice(10));
    expect(moved.timelineRecords.every(r => r.occurredAt.slice(0, 10) <= '2026-12-19')).toBe(true);
  });
  test('is a no-op on the anchor date', () => {
    const base = generateSeedDataset2026();
    expect(rebaseDemoDates(base, '2026-05-20')).toBe(base);
  });
});
