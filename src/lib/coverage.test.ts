import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { computeCoverage, contactStatus, dueText, relativeDays, summarizeCoverage } from './coverage';
import { draftToRecord, emptyDraft, validateDraft } from './recordForm';
import { filterStudents } from './pedagogicalLogic';

const now = new Date('2026-12-15T15:00:00Z');
const today = '2026-12-15';

test('último contato usa só registros visíveis, ignora datas futuras e não inventa College para o MYP', () => {
  const base = createPresentationDataset(now);
  const lia = base.students[0];
  base.timelineRecords.push(
    { ...base.timelineRecords[0], id: 'futuro', occurredAt: '2026-12-30', followUpStatus: 'resolvido' },
    { ...base.timelineRecords[0], id: 'familia-restrita', category: 'family_meeting', occurredAt: '2026-12-01', visibilityLevel: 'restrito_coordenacao', followUpStatus: 'resolvido' },
  );
  const forCoordination = computeCoverage(base, 'coordenacao', today, 45).get(lia.id)!;
  expect(forCoordination.contacts.mentor_chat.last).toBe('2026-12-09');
  expect(forCoordination.contacts.mentor_chat.days).toBe(6);
  expect(forCoordination.contacts.family_meeting.last).toBe('2026-12-01');
  expect(forCoordination.contacts.college_meeting.status).toBe('na');
  const forMentor = computeCoverage(base, 'mentor', today, 45).get(lia.id)!;
  expect(forMentor.contacts.family_meeting.status).toBe('never');
  expect(forMentor.overdueFollowUps).toBe(1);
  expect(forMentor.next?.id).toBe('demo-lia-followup');
});

test('resumo de cobertura conta atrasados e estudantes sem nenhum registro', () => {
  const base = createPresentationDataset(now);
  const coverage = computeCoverage(base, 'coordenacao', today, 45);
  const summary = summarizeCoverage(base.students, coverage);
  expect(summary).toEqual({ total: 4, ok: 2, soon: 0, late: 0, never: 2, covered: 2, pct: 50 });
  expect(contactStatus(40, 45)).toBe('soon');
  expect(contactStatus(46, 45)).toBe('late');
  expect(relativeDays(null)).toBe('Nunca registrado');
  expect(dueText('2026-12-14', today)).toBe('Venceu 14 dez');
  expect(dueText('2026-12-16', today)).toBe('Vence amanhã');
});

test('formulário único: sem próximo passo não cria pendência; datas futuras e prazos inválidos são recusados', () => {
  const base = createPresentationDataset(now);
  const lia = base.students[0];
  const draft = { ...emptyDraft('mentor', 'Prof. Teste', today), summary: 'Conversa sobre a rotina de estudos.' };
  const record = draftToRecord(draft, lia, { uid: 'u', name: 'Prof. Teste' }, 'mentor');
  expect(record.followUpStatus).toBe('resolvido');
  expect(record.actionItems).toBe('');
  expect(record.followUpOwner).toBeUndefined();
  const next = draftToRecord({ ...draft, nextStep: 'Revisar plano', dueDate: '2026-12-20' }, lia, { uid: 'u', name: 'Prof. Teste' }, 'mentor');
  expect(next.followUpStatus).toBe('aberto');
  expect(next.followUpOwner).toBe('Prof. Teste');
  expect(validateDraft({ ...draft, occurredAt: '2026-12-16' }, 'mentor', today).occurredAt).toContain('futuro');
  expect(validateDraft({ ...draft, occurredAt: '2026-12-10', nextStep: 'x', dueDate: '2026-12-09' }, 'mentor', today).dueDate).toContain('anterior');
  expect(validateDraft({ ...draft, dueDate: '2026-12-20' }, 'mentor', today).nextStep).toContain('próximo passo');
  expect(validateDraft({ ...draft, category: 'incident' }, 'mentor', today).category).toBeTruthy();
  expect(validateDraft({ ...draft, summary: 'oi' }, 'mentor', today).summary).toBeTruthy();
  expect(draftToRecord({ ...draft, visibility: 'mentoria' }, lia, { uid: 'u', name: 'P' }, 'professor').visibilityLevel).toBe('geral');
});

test('busca de estudantes ignora acentos', () => {
  const base = createPresentationDataset(now);
  const found = filterStudents(base.students, { classFilter: 'ALL', searchQuery: 'theo ipe', interestFilter: 'ALL', onlyWithAlerts: false });
  expect(found.map(s => s.fullName)).toEqual(['Theo Ipê']);
});
