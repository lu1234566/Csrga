import type { HubDataset, StaffRole, Student, TimelineCategory, TimelineRecord } from '../types/pedagogical';
import { canViewTimelineRecord } from './pedagogicalLogic';

// "Último contato" por estudante: só conta registros estruturados que o perfil pode ver.
// Links de Google Docs e textos de planilha não viram datas de contato automaticamente.
export type ContactKind = 'mentor_chat' | 'family_meeting' | 'college_meeting';
export type ContactStatus = 'ok' | 'soon' | 'late' | 'never' | 'na';
export interface ContactInfo { last: string; days: number | null; status: ContactStatus }
export interface StudentCoverage {
  studentId: string;
  contacts: Record<ContactKind, ContactInfo>;
  lastAny: ContactInfo;
  openFollowUps: number;
  overdueFollowUps: number;
  next?: TimelineRecord;
}
export interface CoverageSummary { total: number; ok: number; soon: number; late: number; never: number; covered: number; pct: number }

export const CONTACT_KINDS: ContactKind[] = ['mentor_chat', 'family_meeting', 'college_meeting'];
export const CONTACT_LABELS: Record<ContactKind, string> = {
  mentor_chat: 'Mentoria',
  family_meeting: 'Família',
  college_meeting: 'College',
};
export const CONTACT_TARGETS = [30, 45, 60, 90] as const;
export const DEFAULT_CONTACT_TARGET = 45;

const DAY = 86_400_000;
export function isoDate(value: string): string {
  const candidate = (value ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return '';
  const parsed = new Date(candidate + 'T12:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === candidate ? candidate : '';
}
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso + 'T12:00:00Z') - Date.parse(fromIso + 'T12:00:00Z')) / DAY);
}
export function contactStatus(days: number | null, target: number): ContactStatus {
  if (days === null) return 'never';
  if (days > target) return 'late';
  return days > Math.round(target * 0.75) ? 'soon' : 'ok';
}
export function appliesTo(kind: ContactKind, student: Student) {
  return kind !== 'college_meeting' || student.programStage === 'DP';
}
const contactCategories = new Set<TimelineCategory>(CONTACT_KINDS);

export function computeCoverage(dataset: HubDataset, role: StaffRole, today: string, target = DEFAULT_CONTACT_TARGET, currentUserUid?: string) {
  const latest = new Map<string, Partial<Record<ContactKind, string>>>();
  const pending = new Map<string, TimelineRecord[]>();
  for (const record of dataset.timelineRecords) {
    if (!canViewTimelineRecord(record, role, currentUserUid)) continue;
    const when = isoDate(record.occurredAt);
    if (when && when <= today && contactCategories.has(record.category)) {
      const row = latest.get(record.studentId) ?? {};
      const kind = record.category as ContactKind;
      if (!row[kind] || row[kind]! < when) row[kind] = when;
      latest.set(record.studentId, row);
    }
    if (record.followUpStatus !== 'resolvido' && record.category !== 'incident'
      && record.visibilityLevel !== 'restrito_coordenacao' && (isoDate(record.followUpDate) || record.actionItems?.trim())) {
      pending.set(record.studentId, [...(pending.get(record.studentId) ?? []), record]);
    }
  }
  const result = new Map<string, StudentCoverage>();
  for (const student of dataset.students) {
    const row = latest.get(student.id) ?? {};
    const info = (kind: ContactKind): ContactInfo => {
      if (!appliesTo(kind, student)) return { last: '', days: null, status: 'na' };
      const last = row[kind] ?? '';
      const days = last ? daysBetween(last, today) : null;
      return { last, days, status: contactStatus(days, target) };
    };
    const contacts = { mentor_chat: info('mentor_chat'), family_meeting: info('family_meeting'), college_meeting: info('college_meeting') };
    const anyLast = CONTACT_KINDS.map(kind => contacts[kind].last).filter(Boolean).sort().at(-1) ?? '';
    const anyDays = anyLast ? daysBetween(anyLast, today) : null;
    const open = (pending.get(student.id) ?? []).sort((a, b) =>
      (isoDate(a.followUpDate) || '9999').localeCompare(isoDate(b.followUpDate) || '9999') || a.id.localeCompare(b.id));
    result.set(student.id, {
      studentId: student.id,
      contacts,
      lastAny: { last: anyLast, days: anyDays, status: contactStatus(anyDays, target) },
      openFollowUps: open.length,
      overdueFollowUps: open.filter(r => isoDate(r.followUpDate) && isoDate(r.followUpDate) < today).length,
      next: open[0],
    });
  }
  return result;
}

export function summarizeCoverage(students: Student[], coverage: Map<string, StudentCoverage>, kind: ContactKind = 'mentor_chat'): CoverageSummary {
  const summary = { total: 0, ok: 0, soon: 0, late: 0, never: 0, covered: 0, pct: 0 };
  for (const student of students) {
    const status = coverage.get(student.id)?.contacts[kind].status;
    if (!status || status === 'na') continue;
    summary.total++;
    summary[status]++;
  }
  summary.covered = summary.ok + summary.soon;
  summary.pct = summary.total ? Math.round(summary.covered / summary.total * 100) : 0;
  return summary;
}

export function needsContact(info: ContactInfo) {
  return info.status === 'late' || info.status === 'never';
}

const shortFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const yearFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
export function shortDate(iso: string, today?: string) {
  const date = isoDate(iso);
  if (!date) return 'Sem data';
  const fmt = today && today.slice(0, 4) !== date.slice(0, 4) ? yearFmt : shortFmt;
  return fmt.format(new Date(date + 'T12:00:00Z')).replaceAll('.', '').replace(' de ', ' ');
}
export function relativeDays(days: number | null) {
  if (days === null) return 'Nunca registrado';
  if (days <= 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  return `Há ${days} dias`;
}
export function dueText(due: string, today: string) {
  const date = isoDate(due);
  if (!date) return 'Sem prazo';
  const diff = daysBetween(today, date);
  if (diff < 0) return `Venceu ${shortDate(date, today)}`;
  if (diff === 0) return 'Vence hoje';
  if (diff === 1) return 'Vence amanhã';
  return `Até ${shortDate(date, today)}`;
}
