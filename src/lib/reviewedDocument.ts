import { documentSnapshot } from './documentSnapshots';
import type { HubDataset, LegacyLink, StaffRole, TimelineCategory } from '../types/pedagogical';

const categories: Partial<Record<LegacyLink['category'], TimelineCategory>> = {
  'Conversa com Mentor': 'mentor_chat',
  'Reunião com Família': 'family_meeting',
  'College Meeting': 'college_meeting',
};

export function reviewableDocument(dataset: HubDataset, role: StaffRole, studentId: string, linkId: string) {
  if (role !== 'coordenacao' || dataset.sourceMode !== 'local') return;
  const student = dataset.students.find(s => s.id === studentId);
  const link = dataset.legacyLinks.find(l => l.id === linkId && l.studentId === studentId);
  if (!student || !link) return;
  const category = categories[link.category];
  const snapshot = documentSnapshot(dataset, link);
  if (!category || snapshot?.status !== 'read' || !snapshot.hasContent || !snapshot.text.trim()
      || !['title_match', 'row_only'].includes(snapshot.identity)) return;
  return { student, category };
}

export function isReviewedDate(value: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
