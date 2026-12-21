import type {
  AcademicMilestone,
  ClassCode,
  HealthCareAlert,
  HubDataset,
  PeiRecord,
  StaffRole,
  Student,
  SupportPlan,
  TimelineCategory,
  TimelineRecord,
  VisibilityLevel,
} from '../types/pedagogical';
import { foldText } from './text';

export interface DashboardKpis {
  totalStudents: number;
  projectsAtRiskOrUnthemed: number;
  convokedWithoutAttendance: number;
  overdueFollowUps: number;
  dietaryAlertsCount: number;
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  coordenacao: 'Coordenação / Orientação',
  mentor: 'Mentor / College Counselor',
  professor: 'Professor Regente',
  apoio_eventos: 'Apoio / Eventos',
};

export const TIMELINE_CATEGORY_LABELS: Record<TimelineCategory, string> = {
  mentor_chat: 'Conversa com Mentor',
  family_meeting: 'Reunião com Família',
  college_meeting: 'College Meeting',
  class_council: 'Conselho de Classe',
  incident: 'Ocorrência',
  observation: 'Observação Pedagógica',
};

export const VISIBILITY_LABELS: Record<VisibilityLevel, string> = {
  geral: 'Geral (Equipe Docente)',
  mentoria: 'Mentoria & Coordenação',
  restrito_coordenacao: 'Restrito à Coordenação',
};

export const MILESTONE_STATUS_LABELS: Record<AcademicMilestone['stageStatus'], string> = {
  nao_informado: 'Etapa não informada',
  nao_iniciado: 'Sem Tema',
  tema_definido: 'Tema Definido',
  em_andamento: 'Em Andamento',
  atencao: 'Risco de Atraso',
  concluido: 'Concluído',
};

export const MILESTONE_TYPE_LABELS: Record<AcademicMilestone['type'], string> = {
  general_project: 'Projeto complementar',
  personal_project: 'Personal Project (MYP)',
  cas: 'CAS (DP)',
  extended_essay: 'Extended Essay (DP)',
};

export const SUPPORT_STATUS_LABELS: Record<SupportPlan['status'], string> = {
  convocado: 'Convocado (Frequenta)',
  voluntario: 'Voluntário',
  nao_frequenta: 'Convocado — Sem Adesão',
  concluido: 'Concluído',
};

export function canAccessFullDirectory(role: StaffRole): boolean {
  return role !== 'apoio_eventos';
}

export function canViewPeiSummary(role: StaffRole): boolean {
  return role === 'coordenacao';
}

export function canViewPeiFlag(role: StaffRole): boolean {
  return role === 'coordenacao' || role === 'mentor' || role === 'professor';
}

export function canViewAuditLogs(role: StaffRole): boolean {
  return role === 'coordenacao';
}

export function canEditMilestones(role: StaffRole): boolean {
  return role === 'coordenacao' || role === 'mentor';
}

export function canEditSupportPlans(role: StaffRole): boolean {
  return role === 'coordenacao' || role === 'mentor' || role === 'professor';
}

export function canViewAlert(alert: HealthCareAlert, role: StaffRole): boolean {
  if (role === 'coordenacao') return true;
  if (role === 'apoio_eventos') {
    return alert.alertType === 'alergia_alimentar' || alert.alertType === 'restricao_religiosa';
  }
  if (role === 'professor') {
    return alert.alertType === 'alergia_alimentar' || alert.alertType === 'restricao_religiosa';
  }
  // mentor
  if (alert.alertType === 'alergia_alimentar' || alert.alertType === 'restricao_religiosa') {
    return true;
  }
  return alert.visibilityLevel !== 'restrito_coordenacao';
}

export function canViewTimelineRecord(
  record: TimelineRecord,
  role: StaffRole,
  currentUserUid?: string
): boolean {
  if (role === 'apoio_eventos') return false;
  if (role === 'coordenacao') return true;
  if (currentUserUid && record.authorUid === currentUserUid) return true;
  if (role === 'mentor') {
    return record.visibilityLevel === 'geral' || record.visibilityLevel === 'mentoria';
  }
  // professor
  return record.visibilityLevel === 'geral';
}

export function getAllowedTimelineCategoriesForRole(role: StaffRole): TimelineCategory[] {
  if (role === 'coordenacao') {
    return [
      'mentor_chat',
      'family_meeting',
      'college_meeting',
      'class_council',
      'incident',
      'observation',
    ];
  }
  if (role === 'mentor') {
    return ['mentor_chat', 'family_meeting', 'college_meeting', 'class_council', 'observation'];
  }
  if (role === 'professor') {
    return ['class_council', 'observation'];
  }
  return [];
}

export function getDefaultVisibilityForCategory(
  category: TimelineCategory,
  role: StaffRole
): VisibilityLevel {
  if (role === 'professor') return 'geral';
  if (category === 'incident') return 'restrito_coordenacao';
  if (category === 'family_meeting' || category === 'mentor_chat' || category === 'college_meeting') {
    return 'mentoria';
  }
  return 'geral';
}

export function isFollowUpOverdue(record: TimelineRecord, referenceDateIso: string): boolean {
  if (!record.followUpDate || record.followUpStatus === 'resolvido') return false;
  return record.followUpDate < referenceDateIso;
}

export function computeKpis(
  dataset: HubDataset,
  classFilter: ClassCode | 'ALL',
  role: StaffRole,
  referenceDateIso: string
): DashboardKpis {
  const students =
    classFilter === 'ALL'
      ? dataset.students
      : dataset.students.filter((s) => s.classCode === classFilter);

  const studentIds = new Set(students.map((s) => s.id));

  const projectsAtRiskOrUnthemed = dataset.milestones.filter(
    (m) =>
      studentIds.has(m.studentId) &&
      (m.stageStatus === 'nao_iniciado' || m.stageStatus === 'atencao')
  ).length;

  const convokedWithoutAttendance = dataset.supportPlans.filter(
    (p) => studentIds.has(p.studentId) && p.status === 'nao_frequenta'
  ).length;

  const overdueFollowUps = dataset.timelineRecords.filter(
    (r) =>
      studentIds.has(r.studentId) &&
      canViewTimelineRecord(r, role) &&
      isFollowUpOverdue(r, referenceDateIso)
  ).length;

  const dietaryAlertsCount = dataset.alerts.filter(
    (a) =>
      studentIds.has(a.studentId) &&
      (a.alertType === 'alergia_alimentar' || a.alertType === 'restricao_religiosa')
  ).length;

  return {
    totalStudents: students.length,
    projectsAtRiskOrUnthemed,
    convokedWithoutAttendance,
    overdueFollowUps,
    dietaryAlertsCount,
  };
}

export interface StudentFilterOptions {
  classFilter: ClassCode | 'ALL';
  searchQuery: string;
  interestFilter: string;
  onlyWithAlerts: boolean;
}

export function filterStudents(students: Student[], opts: StudentFilterOptions): Student[] {
  const q = foldText(opts.searchQuery);
  return students.filter((student) => {
    if (opts.classFilter !== 'ALL' && student.classCode !== opts.classFilter) {
      return false;
    }
    if (opts.interestFilter !== 'ALL' && !student.areasOfInterest.includes(opts.interestFilter)) {
      return false;
    }
    if (
      opts.onlyWithAlerts &&
      !student.hasPei &&
      !student.hasDietaryAlert &&
      !student.hasCareAlert &&
      !student.councilAlert
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      student.fullName,
      student.raCode,
      student.institutionalEmail,
      student.classCode,
      ...student.areasOfInterest,
      ...student.clubs,
      ...student.olympiads,
    ].join(' ');
    return foldText(haystack).includes(q);
  });
}

export interface TimelineFormValidationResult {
  valid: boolean;
  errors: Partial<Record<'summary' | 'actionItems' | 'followUpDate' | 'category' | 'occurredAt', string>>;
}

export function validateTimelineInput(input: {
  category: TimelineCategory;
  summary: string;
  actionItems: string;
  followUpDate: string;
  role: StaffRole;
  occurredAt?: string;
  today?: string;
}): TimelineFormValidationResult {
  const errors: TimelineFormValidationResult['errors'] = {};
  const allowedCategories = getAllowedTimelineCategoriesForRole(input.role);

  if (!allowedCategories.includes(input.category)) {
    errors.category = 'Seu perfil não tem permissão para registrar esta categoria.';
  }

  const trimmedSummary = input.summary.trim();
  if (trimmedSummary.length < 5) {
    errors.summary = 'Informe um resumo objetivo com pelo menos 5 caracteres.';
  } else if (trimmedSummary.length > 2500) {
    errors.summary = 'O resumo excede o limite de 2.500 caracteres.';
  }

  if (input.actionItems.trim().length > 1200) {
    errors.actionItems = 'Os encaminhamentos excedem o limite de 1.200 caracteres.';
  }

  if (input.followUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.followUpDate)) {
    errors.followUpDate = 'Use o formato de data AAAA-MM-DD.';
  }

  if (input.occurredAt !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurredAt)) {
      errors.occurredAt = 'Informe a data do atendimento.';
    } else if (input.today && input.occurredAt > input.today) {
      errors.occurredAt = 'A data do atendimento não pode estar no futuro.';
    } else if (!errors.followUpDate && input.followUpDate && input.followUpDate < input.occurredAt) {
      errors.followUpDate = 'O prazo não pode ser anterior à data do atendimento.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface SanitizedFamilyReport {
  student: Student;
  milestones: AcademicMilestone[];
  supportPlans: SupportPlan[];
  timelineRecords: TimelineRecord[];
  alerts: HealthCareAlert[];
  peiIncluded: PeiRecord | null;
  maskedSensitiveCount: number;
  maskedReasons: string[];
}

export function buildSanitizedFamilyReport(params: {
  student: Student;
  milestones: AcademicMilestone[];
  supportPlans: SupportPlan[];
  timelineRecords: TimelineRecord[];
  alerts: HealthCareAlert[];
  peiRecord?: PeiRecord;
  privacyMask: boolean;
  role: StaffRole;
}): SanitizedFamilyReport {
  const { student, milestones, supportPlans, timelineRecords, alerts, peiRecord, privacyMask, role } =
    params;

  const maskedReasons: string[] = [];
  let maskedSensitiveCount = 0;

  const visibleTimeline = timelineRecords.filter((r) => {
    if (!canViewTimelineRecord(r, role)) {
      maskedSensitiveCount += 1;
      return false;
    }
    if (privacyMask && (r.visibilityLevel === 'restrito_coordenacao' || r.category === 'incident')) {
      maskedSensitiveCount += 1;
      return false;
    }
    return true;
  });

  if (
    privacyMask &&
    timelineRecords.some(
      (r) => r.visibilityLevel === 'restrito_coordenacao' || r.category === 'incident'
    )
  ) {
    maskedReasons.push('Ocorrências e registros restritos à Coordenação foram ocultados.');
  }

  const visibleAlerts = alerts.filter((a) => {
    if (!canViewAlert(a, role)) {
      maskedSensitiveCount += 1;
      return false;
    }
    if (privacyMask && (a.alertType === 'alerta_emocional' || a.visibilityLevel === 'restrito_coordenacao')) {
      maskedSensitiveCount += 1;
      return false;
    }
    return true;
  });

  if (
    privacyMask &&
    alerts.some(
      (a) => a.alertType === 'alerta_emocional' || a.visibilityLevel === 'restrito_coordenacao'
    )
  ) {
    maskedReasons.push('Alertas emocionais e clínicos restritos foram ocultados da pauta.');
  }

  let peiIncluded: PeiRecord | null = null;
  if (peiRecord) {
    if (privacyMask || !canViewPeiSummary(role)) {
      maskedSensitiveCount += 1;
      maskedReasons.push('Resumo clínico do PEI mascarado conforme política LGPD.');
    } else {
      peiIncluded = peiRecord;
    }
  }

  return {
    student,
    milestones,
    supportPlans,
    timelineRecords: visibleTimeline,
    alerts: visibleAlerts,
    peiIncluded,
    maskedSensitiveCount,
    maskedReasons,
  };
}

const TAXONOMY_MAP: Record<string, string> = {
  moda: 'Moda & Design',
  fashion: 'Moda & Design',
  commnications: 'Comunicação',
  communications: 'Comunicação',
  comunicacao: 'Comunicação',
  achitecture: 'Arquitetura',
  architecture: 'Arquitetura',
  arquitetura: 'Arquitetura',
  business: 'Business & Economia',
  negocios: 'Business & Economia',
  economia: 'Business & Economia',
  engenharia: 'Engenharia',
  engineering: 'Engenharia',
  medicina: 'Medicina & Saúde',
  medicine: 'Medicina & Saúde',
  direito: 'Direito & RI',
  law: 'Direito & RI',
  'computer science': 'Ciência da Computação',
  computacao: 'Ciência da Computação',
  artes: 'Artes & Cinema',
  arts: 'Artes & Cinema',
  psicologia: 'Psicologia',
  psychology: 'Psicologia',
};

export function normalizeLegacyTerm(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return TAXONOMY_MAP[cleaned] ?? raw.trim();
}
