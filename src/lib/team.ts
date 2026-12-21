import type { ClassCode, HubDataset, Student, TeamMember } from '../types/pedagogical';
export type { TeamMember } from '../types/pedagogical';
import { CLASS_CODES } from './studentRegistration';
import { cleanOwner, NO_OWNER, ownerKey, type FollowUpRow } from './followUps';
import { foldText } from './text';

export const TEAM_FOCUS_OPTIONS = [
  'Coordenação geral', 'Mentoria', 'College Counseling', 'CAS e projetos', 'Família e cuidado', 'Apoio pedagógico',
] as const;

export type MemberDraft = { name: string; focus: string; classCodes: ClassCode[]; email?: string };
export type MemberErrors = Partial<Record<'name' | 'focus' | 'email', string>>;
const EMAIL = /^[^\s@/]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const cleanEmail = (email?: string) => (email ?? '').trim().toLowerCase();

export const sameName = (a: string, b: string) => foldText(cleanOwner(a)) === foldText(cleanOwner(b));

/** `domain`: na base compartilhada, só e-mails do mesmo domínio da conta de quem cadastra. */
/** Contas pessoais: só ganham acesso pelo console do Firebase. Mesma lista de firestore.rules (isPersonalDomain). */
export const PERSONAL_EMAIL_DOMAINS = ['gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.com.br', 'outlook.com', 'outlook.com.br',
  'live.com', 'msn.com', 'yahoo.com', 'yahoo.com.br', 'icloud.com', 'me.com', 'bol.com.br', 'uol.com.br',
  'terra.com.br', 'ig.com.br', 'proton.me', 'protonmail.com'];

export function validateMember(draft: MemberDraft, team: TeamMember[], editingId?: string, domain?: string): MemberErrors {
  const errors: MemberErrors = {};
  const name = cleanOwner(draft.name);
  if (name.length < 3) errors.name = 'Informe o nome com pelo menos 3 letras.';
  else if (name.length > 100) errors.name = 'Use no máximo 100 caracteres.';
  else if (/^[=+@-]/.test(name)) errors.name = 'O nome não pode começar com =, +, @ ou -.';
  else if (team.some(m => m.id !== editingId && sameName(m.name, name))) errors.name = 'Já existe alguém com este nome na equipe.';
  const focus = draft.focus.trim();
  if (!focus) errors.focus = 'Escolha a função na equipe.';
  else if (focus.length > 60) errors.focus = 'Use no máximo 60 caracteres.';
  const email = cleanEmail(draft.email);
  if (email) {
    if (!EMAIL.test(email) || email.length > 120) errors.email = 'Confira o e-mail (ex.: nome@escola.com.br).';
    else if (domain && email.split('@')[1] !== domain) errors.email = `Use um e-mail @${domain}, o mesmo domínio da sua conta.`;
    else if (domain && PERSONAL_EMAIL_DOMAINS.includes(email.split('@')[1]) && team.find(m => m.id === editingId)?.email !== email)
      errors.email = 'Contas pessoais (Gmail, Hotmail…) só são liberadas no console do Firebase. Use o e-mail da escola.';
    else if (team.some(m => m.id !== editingId && m.email === email)) errors.email = 'Este e-mail já está com outra pessoa da equipe.';
  }
  return errors;
}

export function memberFromDraft(draft: MemberDraft, id: string, active = true): TeamMember {
  const classCodes = CLASS_CODES.filter(code => draft.classCodes.includes(code));
  const email = cleanEmail(draft.email);
  return { id, name: cleanOwner(draft.name), focus: draft.focus.trim(), classCodes, active, ...(email ? { email } : {}) };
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
      || !Array.isArray(m.classCodes) || m.classCodes.some(code => !CLASS_CODES.includes(code))
      || (m.email !== undefined && (typeof m.email !== 'string' || !EMAIL.test(cleanEmail(m.email))))) throw new Error('Pessoa da equipe inválida.');
    ids.add(m.id);
    const email = cleanEmail(m.email);
    return { id: m.id, name: cleanOwner(m.name), focus: m.focus.trim(), classCodes: CLASS_CODES.filter(c => m.classCodes.includes(c)), active: m.active, ...(email ? { email } : {}) };
  });
}

/**
 * Mudanças de acesso à base compartilhada depois de salvar a equipe: e-mail novo ou pessoa reativada libera;
 * e-mail trocado, apagado ou pessoa desativada retira. Só toca nos e-mails que mudaram nesta gravação.
 */
export function accessChanges(before: TeamMember[], after: TeamMember[]): { email: string; name: string; active: boolean }[] {
  const state = (team: TeamMember[]) => {
    const map = new Map<string, { name: string; active: boolean }>();
    for (const m of team) if (m.email) map.set(m.email, { name: m.name, active: m.active });
    return map;
  };
  const was = state(before);
  const now = state(after);
  const out: { email: string; name: string; active: boolean }[] = [];
  for (const [email, row] of now) {
    const old = was.get(email);
    if (!old || old.active !== row.active || old.name !== row.name) out.push({ email, name: row.name, active: row.active });
  }
  for (const [email, row] of was) if (!now.has(email) && row.active) out.push({ email, name: row.name, active: false });
  return out;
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
