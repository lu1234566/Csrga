export type ClassCode = '1MIN1' | '2MIN1' | '2MIN2' | '3MIN1' | 'SEM_TURMA';
export type ProgramStage = 'MYP' | 'DP';
export type StudentStatus = 'ativo' | 'transferido';

export type StaffRole = 'coordenacao' | 'mentor' | 'professor' | 'apoio_eventos';

export type MilestoneType = 'personal_project' | 'cas' | 'extended_essay' | 'general_project';
export type MilestoneStatus =
  | 'nao_informado'
  | 'nao_iniciado'
  | 'tema_definido'
  | 'em_andamento'
  | 'atencao'
  | 'concluido';

export type SupportStatus = 'convocado' | 'voluntario' | 'nao_frequenta' | 'concluido';

export type TimelineCategory =
  | 'mentor_chat'
  | 'family_meeting'
  | 'college_meeting'
  | 'class_council'
  | 'incident'
  | 'observation';

export type FollowUpStatus = 'aberto' | 'em_progresso' | 'resolvido';
export type VisibilityLevel = 'geral' | 'mentoria' | 'restrito_coordenacao';

export type AlertType =
  | 'alergia_alimentar'
  | 'restricao_religiosa'
  | 'acompanhamento_especial'
  | 'alerta_emocional';

export type AlertSeverity = 'info' | 'atencao' | 'critico';

export interface ClassInfo {
  id: ClassCode;
  code: ClassCode;
  label: string;
  programStage: ProgramStage;
  leadMentor: string;
  studentCount: number;
  legacyDocsCount: number;
}

export interface Student {
  id: string;
  raCode: string;
  fullName: string;
  institutionalEmail: string;
  classCode: ClassCode;
  programStage: ProgramStage;
  academicYear: number;
  status: StudentStatus;
  areasOfInterest: string[];
  clubs: string[];
  olympiads: string[];
  hasPei: boolean;
  hasDietaryAlert: boolean;
  hasCareAlert: boolean;
  councilAlert: boolean;
  councilSummary: string;
  hasMailtoInSource: boolean;
  registrationSource?: 'manual' | 'batch';
}

export interface AcademicMilestone {
  id: string;
  studentId: string;
  classCode: ClassCode;
  type: MilestoneType;
  subjectArea: string;
  titleOrTopic: string;
  supervisorName: string;
  stageStatus: MilestoneStatus;
  nextDeadline: string;
  notes: string;
  /** Planilha de origem, após conferência explícita pela coordenação. */
  historicalSource?: { kind:'spreadsheet'; sheet:string; cell:string; reviewedAt:string };
}

export interface SupportPlan {
  id: string;
  studentId: string;
  classCode: ClassCode;
  subject: string;
  status: SupportStatus;
  attendanceRate: number;
  attendanceRecorded?: boolean;
  hasPei: boolean;
  legacyDocUrl?: string;
}

export interface PeiRecord {
  studentId: string;
  peiSummary: string;
  accommodations: string;
  lastReviewDate: string;
}

export interface TimelineRecord {
  id: string;
  studentId: string;
  classCode: ClassCode;
  authorUid: string;
  authorName: string;
  category: TimelineCategory;
  occurredAt: string;
  summary: string;
  actionItems: string;
  followUpDate: string;
  followUpStatus: FollowUpStatus;
  followUpOwner?: string;
  councilDecision?: { term:string; subject:string };
  visibilityLevel: VisibilityLevel;
  /** A data do relato pode estar ausente quando a origem não permite confirmá-la. */
  historicalSource?: { kind:'document'; linkId:string; documentId:string; reviewedAt:string };
}

export interface HealthCareAlert {
  id: string;
  studentId: string;
  studentName: string;
  classCode: ClassCode;
  alertType: AlertType;
  description: string;
  severity: AlertSeverity;
  visibilityLevel: VisibilityLevel;
}

export interface LegacyLink {
  id: string;
  studentId: string;
  classCode: ClassCode;
  category:
    | 'Conversa com Mentor'
    | 'Reunião com Família'
    | 'College Meeting'
    | 'CAS'
    | 'Ocorrência'
    | 'PEI' | 'Observação' | 'Reunião com coordenação' | 'Outro documento';
  title: string;
  googleDocUrl: string;
  migratedAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface EtlAnomaly {
  id: string;
  sourceSheet: string;
  cellRef: string;
  category: 'Taxonomia' | 'Hiperlink' | 'Identificador' | 'Coluna Vazia';
  rawValue: string;
  normalizedValue: string;
  status: 'Saneado' | 'Revisão Manual';
}

export interface SourceField { cell:string; label:string; value:string; link:string; comment?:{text:string;author:string}; }
export interface SourceRow { studentId?:string|null; sheet:string; row:number; fields:SourceField[]; }
export interface SourceInfo { namedRows:number; emailLinks:number; documentLinks:number; distinctDocumentIds:number; unassignedRows:number; files:number; originalDocumentLinks?:number; sourcePolicy?:'separated-v1'; }
// Read-only private copies; raw unreviewed text is never a family timeline record.
export interface DocumentSnapshot {
  linkId:string; studentId:string; documentId:string; checkedAt:string;
  status:'read'|'held'|'denied'|'error'|'unverified';
  identity:'title_match'|'row_only'|'title_conflict'|'not_checked';
  title:string; text:string; dateMentions:string[]; hasContent:boolean;
}
/** Pessoa da equipe que usa o Mentoria360 (coordenação, mentoria, college...). */
export interface TeamMember {
  id: string;
  name: string;
  /** Função na equipe, em texto curto (ex.: Mentoria, College Counseling). */
  focus: string;
  /** Turmas que a pessoa acompanha. Vazio = todas. */
  classCodes: ClassCode[];
  active: boolean;
  /** Conta Google da escola. Na base compartilhada, é o que libera a entrada da pessoa. */
  email?: string;
}

export interface HubDataset {
  team?: TeamMember[];
  documentSnapshots?: DocumentSnapshot[];
  sourceMode?: 'local';
  sourceRows?: SourceRow[];
  sourceResources?: SourceRow[];
  sourceInfo?: SourceInfo;
  classes: ClassInfo[];
  students: Student[];
  milestones: AcademicMilestone[];
  supportPlans: SupportPlan[];
  peiRecords: Record<string, PeiRecord>;
  timelineRecords: TimelineRecord[];
  alerts: HealthCareAlert[];
  legacyLinks: LegacyLink[];
  auditLogs: AuditLog[];
  etlAnomalies: EtlAnomaly[];
}

export type ActiveView = 'home' | 'classes' | 'student' | 'council' | 'reports' | 'admin' | 'dietary';
