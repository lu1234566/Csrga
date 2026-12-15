import type { WorkspaceEntry } from '../components/WorkspaceV2';
import type { StaffRole } from '../types/pedagogical';

export const COLLEGE_SAT_MODULE = 'college_sat';
export const canEditCollege = (role: StaffRole) => role === 'coordenacao' || role === 'mentor';

// SAT total scores are reported on a 400–1600 scale, in increments of ten.
export function isValidSat(value: string): boolean {
  return value === '' || (/^\d{3,4}$/.test(value) && Number(value) >= 400 && Number(value) <= 1600 && Number(value) % 10 === 0);
}
export function studentSat(entries: WorkspaceEntry[], studentId: string, year: number): string {
  return entries.filter(e => e.moduleId === COLLEGE_SAT_MODULE && e.studentId === studentId && e.year === year)
    .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.values.score ?? '';
}
export function updateStudentSat(entries: WorkspaceEntry[], studentId: string, year: number, score: string, role: StaffRole): WorkspaceEntry[] {
  if (!canEditCollege(role) || !isValidSat(score)) return entries;
  const remaining = entries.filter(e => !(e.moduleId === COLLEGE_SAT_MODULE && e.studentId === studentId && e.year === year));
  return score ? [...remaining, {id: crypto.randomUUID(), moduleId: COLLEGE_SAT_MODULE, studentId, year, title:'SAT obtido', status:'Registrado', values:{score}, updatedAt:new Date().toISOString()}] : remaining;
}
export function satGap(target: string, obtained: string): number | null {
  return target && obtained && isValidSat(target) && isValidSat(obtained) ? Number(target) - Number(obtained) : null;
}
