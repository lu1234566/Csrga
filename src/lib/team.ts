import type { ClassCode, HubDataset, Student, TeamMember } from '../types/pedagogical';
export type { TeamMember } from '../types/pedagogical';
import { CLASS_CODES } from './studentRegistration';
import { cleanOwner, NO_OWNER, ownerKey, type FollowUpRow } from './followUps';
import { foldText } from './text';

export const TEAM_FOCUS_OPTIONS = [
  'Coordenação geral', 'Mentoria', 'College Counseling', 'CAS e projetos', 'Família e cuidado', 'Apoio pedagógico',
] as const;

export type MemberDraft = { name: string; focus: string; classCodes: ClassCode[] };
export type MemberErrors = Partial<Record<'name' | 'focus', string>>;

export const sameName = (a: string, b: string) => foldText(cleanOwner(a)) === foldText(cleanOwner(b));

export function validateMember(draft: MemberDraft, team: TeamMember[], editingId?: string): MemberErrors {
  const errors: MemberErrors = {};
  const name = cleanOwner(draft.name);
  if (name.length < 3) errors.name = 'Informe o nome com pelo menos 3 letras.';
  else if (name.length > 100) errors.name = 'Use no máximo 100 caracteres.';
  else if (/^[=+@-]/.test(name)) errors.name = 'O nome não pode começar com =, +, @ ou -.';
  else if (team.some(m => m.id !== editingId && sameName(m.name, name))) errors.name = 'Já existe alguém com este nome na equipe.';
  const focus = draft.focus.trim();
  if (!focus) errors.focus = 'Escolha a função na equipe.';
  else if (focus.length > 60) errors.focus = 'Use no máximo 60 caracteres.';
  return errors;
}

export function memberFromDraft(draft: MemberDraft, id: string, active = true): TeamMember {
  const classCodes = CLASS_CODES.filter(code => draft.classCodes.includes(code));
  return { id, name: cleanOwner(draft.name), focus: draft.focus.trim(), classCodes, active };
}

/** Confere a equipe guardada na base (cofre ou convite). Lança erro se algo não fizer sentido. */
export function validateTeam(input: unknown): TeamMember[] {
  if (!Array.isArray(input) || input.length > 200) throw new Error('Equipe inválida.');
  const ids = new Set<string>();
  return input.map(raw => {
    const m = raw as TeamMember;
    if (!m || typeof m.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(m.id) || ids.has(m.id)
      || typeof m.name !== 'string' || !cleanOwner(m.name) || m.name.length > 100
      || typeof m.focus !== 'string' || m.focus.length > 60 || typeof m.active !== 'boolean'
      || !Array.isArray(m.classCodes) || m.classCodes.some(code => !CLASS_CODES.includes(code))) throw new Error('Pessoa da equipe inválida.');
    ids.add(m.id);
    return { id: m.id, name: cleanOwner(m.name), focus: m.focus.trim(), classCodes: CLASS_CODES.filter(c => m.classCodes.includes(c)), active: m.active };
  });
}

export const activeTeam = (dataset: Pick<HubDataset, 'team'>) => (dataset.team ?? []).filter(m => m.active);

export const coversStudent = (member: TeamMember | undefined, student: Pick<Student, 'classCode'>) =>
  !member || !member.classCodes.length || member.classCodes.includes(student.classCode);

export const classSummary = (member: TeamMember) => member.classCodes.length
  ? member.classCodes.map(code => code === 'SEM_TURMA' ? 'Sem turma' : code).join(', ')
  : 'Todas as turmas';

/**
 * "Meu trabalho": o que está com a pessoa e o que está sem responsável nas turmas dela.
 * Sem pessoa identificada, devolve tudo.
 */
export function myFollowUps(rows: FollowUpRow[], member: TeamMember | undefined) {
  if (!member) return rows;
  const mine = ownerKey(member.name);
  return rows.filter(r => r.ownerId === mine || (r.ownerId === NO_OWNER && coversStudent(member, r.student)));
}

const STORAGE_PREFIX = 'mentoria360:quem-usa:';
/** Só o identificador fica no navegador; o nome continua dentro da base. */
export function readStoredMember(mode: string): string {
  try { return localStorage.getItem(STORAGE_PREFIX + mode) ?? ''; } catch { return ''; }
}
export function storeMember(mode: string, id: string) {
  try { if (id) localStorage.setItem(STORAGE_PREFIX + mode, id); else localStorage.removeItem(STORAGE_PREFIX + mode); } catch { /* navegação privada */ }
}
