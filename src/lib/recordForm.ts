import type { StaffRole, Student, TimelineCategory, TimelineRecord, VisibilityLevel } from '../types/pedagogical';
import { getAllowedTimelineCategoriesForRole, getDefaultVisibilityForCategory, validateTimelineInput } from './pedagogicalLogic';

// Um único formulário de registro para o atalho global, a ficha do estudante e a grade da turma.
export interface RecordDraft {
  category: TimelineCategory;
  occurredAt: string;
  summary: string;
  nextStep: string;
  owner: string;
  dueDate: string;
  visibility: VisibilityLevel;
}
export type RecordErrors = Partial<Record<'category' | 'occurredAt' | 'summary' | 'nextStep' | 'dueDate', string>>;

export const RECORD_TEMPLATES: { label: string; category: TimelineCategory; summary: string; nextStep: string }[] = [
  { label: 'Conversa de projeto', category: 'mentor_chat', summary: 'Conversa individual para revisar o andamento do projeto e o cronograma das próximas entregas.', nextStep: 'Revisar a próxima entrega parcial na próxima mentoria.' },
  { label: 'Reunião com família', category: 'family_meeting', summary: 'Reunião com responsáveis sobre rotina de estudos, bem-estar e apoios disponíveis.', nextStep: 'Dar retorno à família sobre a evolução combinada.' },
  { label: 'Conselho de classe', category: 'class_council', summary: 'Sinalização do conselho sobre desempenho e participação em aula.', nextStep: 'Acompanhar a frequência no apoio da disciplina.' },
];

export function emptyDraft(role: StaffRole, owner: string, today: string, category?: TimelineCategory): RecordDraft {
  const allowed = getAllowedTimelineCategoriesForRole(role);
  const chosen = category && allowed.includes(category) ? category : allowed[0] ?? 'observation';
  return { category: chosen, occurredAt: today, summary: '', nextStep: '', owner, dueDate: '', visibility: getDefaultVisibilityForCategory(chosen, role) };
}

export function validateDraft(draft: RecordDraft, role: StaffRole, today: string): RecordErrors {
  const hasNext = Boolean(draft.nextStep.trim());
  const result = validateTimelineInput({
    category: draft.category, summary: draft.summary, actionItems: draft.nextStep,
    followUpDate: hasNext ? draft.dueDate : '', role, occurredAt: draft.occurredAt, today,
  });
  const errors: RecordErrors = {};
  if (result.errors.category) errors.category = result.errors.category;
  if (result.errors.occurredAt) errors.occurredAt = result.errors.occurredAt;
  if (result.errors.summary) errors.summary = result.errors.summary;
  if (result.errors.actionItems) errors.nextStep = result.errors.actionItems;
  if (result.errors.followUpDate) errors.dueDate = result.errors.followUpDate;
  if (!hasNext && (draft.dueDate || '').trim() && !errors.dueDate) errors.nextStep = 'Descreva o próximo passo ou apague o prazo.';
  return errors;
}

export function draftToRecord(draft: RecordDraft, student: Student, author: { uid: string; name: string }, role: StaffRole): Omit<TimelineRecord, 'id'> {
  const nextStep = draft.nextStep.trim();
  return {
    studentId: student.id,
    classCode: student.classCode,
    authorUid: author.uid,
    authorName: author.name,
    category: draft.category,
    occurredAt: draft.occurredAt,
    summary: draft.summary.trim(),
    actionItems: nextStep,
    followUpDate: nextStep ? draft.dueDate : '',
    followUpStatus: nextStep ? 'aberto' : 'resolvido',
    ...(nextStep && draft.owner.trim() ? { followUpOwner: draft.owner.trim().replace(/\s+/g, ' ') } : {}),
    visibilityLevel: role === 'professor' ? 'geral' : draft.visibility,
  };
}

export function visibilityChoices(role: StaffRole): VisibilityLevel[] {
  if (role === 'professor') return ['geral'];
  if (role === 'coordenacao') return ['geral', 'mentoria', 'restrito_coordenacao'];
  return ['geral', 'mentoria'];
}
