import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSanitizedFamilyReport,
  canViewAlert,
  canViewPeiSummary,
  canViewTimelineRecord,
  computeKpis,
  filterStudents,
  normalizeLegacyTerm,
  validateTimelineInput,
} from './pedagogicalLogic';
import type { HealthCareAlert, HubDataset, Student, TimelineRecord } from '../types/pedagogical';

const sampleStudent: Student = {
  id: 'stu_01',
  raCode: 'RA26001',
  fullName: 'Helena Vasconcelos',
  institutionalEmail: 'ra26001@colegio.edu.br',
  classCode: '1MIN1',
  programStage: 'MYP',
  academicYear: 2026,
  status: 'ativo',
  areasOfInterest: ['Arquitetura', 'Artes & Cinema'],
  clubs: ['Clube de Robótica'],
  olympiads: ['OBMEP'],
  hasPei: true,
  hasDietaryAlert: true,
  hasCareAlert: true,
  councilAlert: true,
  councilSummary: 'Queda pontual em Matemática no 1º trimestre.',
  hasMailtoInSource: true,
};

const restrictedRecord: TimelineRecord = {
  id: 'tl_1',
  studentId: 'stu_01',
  classCode: '1MIN1',
  authorUid: 'coord_1',
  authorName: 'Coord. Mariana',
  category: 'incident',
  occurredAt: '2026-04-10',
  summary: 'Ocorrência disciplinar sigilosa registrada.',
  actionItems: 'Acompanhar com família.',
  followUpDate: '2026-04-15',
  followUpStatus: 'aberto',
  visibilityLevel: 'restrito_coordenacao',
};

const mentorRecord: TimelineRecord = {
  id: 'tl_2',
  studentId: 'stu_01',
  classCode: '1MIN1',
  authorUid: 'mentor_1',
  authorName: 'Mentor Lucas',
  category: 'mentor_chat',
  occurredAt: '2026-05-02',
  summary: 'Definição inicial do escopo do Personal Project.',
  actionItems: 'Trazer 3 referências até sexta.',
  followUpDate: '2026-12-20',
  followUpStatus: 'em_progresso',
  visibilityLevel: 'mentoria',
};

const generalRecord: TimelineRecord = {
  id: 'tl_3',
  studentId: 'stu_01',
  classCode: '1MIN1',
  authorUid: 'prof_1',
  authorName: 'Prof. Carla',
  category: 'class_council',
  occurredAt: '2026-05-05',
  summary: 'Conselho indicou reforço em Química.',
  actionItems: 'Encaminhar para plantão.',
  followUpDate: '2026-05-10',
  followUpStatus: 'resolvido',
  visibilityLevel: 'geral',
};

const dietaryAlert: HealthCareAlert = {
  id: 'al_1',
  studentId: 'stu_01',
  studentName: 'Helena Vasconcelos',
  classCode: '1MIN1',
  alertType: 'alergia_alimentar',
  description: 'Alergia severa a amendoim e oleaginosas.',
  severity: 'critico',
  visibilityLevel: 'geral',
};

const emotionalAlert: HealthCareAlert = {
  id: 'al_2',
  studentId: 'stu_01',
  studentName: 'Helena Vasconcelos',
  classCode: '1MIN1',
  alertType: 'alerta_emocional',
  description: 'Acompanhamento psicopedagógico externo em curso.',
  severity: 'atencao',
  visibilityLevel: 'restrito_coordenacao',
};

test('RBAC timeline visibility enforces LGPD boundaries across all 4 roles', () => {
  assert.equal(canViewTimelineRecord(restrictedRecord, 'coordenacao'), true);
  assert.equal(canViewTimelineRecord(restrictedRecord, 'mentor'), false);
  assert.equal(canViewTimelineRecord(restrictedRecord, 'professor'), false);
  assert.equal(canViewTimelineRecord(restrictedRecord, 'apoio_eventos'), false);

  assert.equal(canViewTimelineRecord(mentorRecord, 'mentor'), true);
  assert.equal(canViewTimelineRecord(mentorRecord, 'professor'), false);

  assert.equal(canViewTimelineRecord(generalRecord, 'professor'), true);
  assert.equal(canViewTimelineRecord(generalRecord, 'apoio_eventos'), false);
});

test('RBAC alert visibility isolates Apoio/Eventos strictly to dietary alerts', () => {
  assert.equal(canViewAlert(dietaryAlert, 'apoio_eventos'), true);
  assert.equal(canViewAlert(emotionalAlert, 'apoio_eventos'), false);
  assert.equal(canViewAlert(emotionalAlert, 'professor'), false);
  assert.equal(canViewAlert(emotionalAlert, 'mentor'), false);
  assert.equal(canViewAlert(emotionalAlert, 'coordenacao'), true);
  assert.equal(canViewPeiSummary('coordenacao'), true);
  assert.equal(canViewPeiSummary('mentor'), false);
  assert.equal(canViewPeiSummary('professor'), false);
  assert.equal(canViewPeiSummary('apoio_eventos'), false);
});

test('Family report sanitizer masks restricted records, incidents, emotional alerts, and PEI', () => {
  const report = buildSanitizedFamilyReport({
    student: sampleStudent,
    milestones: [],
    supportPlans: [],
    timelineRecords: [restrictedRecord, mentorRecord, generalRecord],
    alerts: [dietaryAlert, emotionalAlert],
    peiRecord: {
      studentId: 'stu_01',
      peiSummary: 'Laudo confidencial com tempo estendido.',
      accommodations: 'Prova em sala silenciosa.',
      lastReviewDate: '2026-03-10',
    },
    privacyMask: true,
    role: 'coordenacao',
  });

  assert.equal(report.timelineRecords.length, 2);
  assert.equal(report.alerts.length, 1);
  assert.equal(report.alerts[0].alertType, 'alergia_alimentar');
  assert.equal(report.peiIncluded, null);
  assert.equal(report.maskedSensitiveCount, 3);
  assert.ok(report.maskedReasons.length >= 2);
});

test('validateTimelineInput blocks empty summaries and unauthorized categories', () => {
  const invalidEmpty = validateTimelineInput({
    category: 'mentor_chat',
    summary: 'abc',
    actionItems: '',
    followUpDate: '2026-06-01',
    role: 'mentor',
  });
  assert.equal(invalidEmpty.valid, false);
  assert.ok(invalidEmpty.errors.summary);

  const invalidRoleCat = validateTimelineInput({
    category: 'incident',
    summary: 'Tentativa de registro de ocorrência por professor.',
    actionItems: '',
    followUpDate: '',
    role: 'professor',
  });
  assert.equal(invalidRoleCat.valid, false);
  assert.ok(invalidRoleCat.errors.category);

  const validEntry = validateTimelineInput({
    category: 'mentor_chat',
    summary: 'Conversa produtiva sobre escolha de universidades no exterior.',
    actionItems: 'Revisar lista de 6 universidades.',
    followUpDate: '2026-06-15',
    role: 'mentor',
  });
  assert.equal(validEntry.valid, true);
});

test('KPI calculations respect class filtering, overdue deadlines, and non-attendance', () => {
  const dataset: HubDataset = {
    classes: [],
    students: [sampleStudent],
    milestones: [
      {
        id: 'm1',
        studentId: 'stu_01',
        classCode: '1MIN1',
        type: 'personal_project',
        subjectArea: 'Design',
        titleOrTopic: 'A definir',
        supervisorName: 'Prof. Ana',
        stageStatus: 'nao_iniciado',
        nextDeadline: '2026-06-01',
        notes: '',
      },
    ],
    supportPlans: [
      {
        id: 'sp1',
        studentId: 'stu_01',
        classCode: '1MIN1',
        subject: 'Math AA',
        status: 'nao_frequenta',
        attendanceRate: 25,
        hasPei: true,
      },
    ],
    peiRecords: {},
    timelineRecords: [restrictedRecord, mentorRecord, generalRecord],
    alerts: [dietaryAlert, emotionalAlert],
    legacyLinks: [],
    auditLogs: [],
    etlAnomalies: [],
  };

  const kpisCoord = computeKpis(dataset, '1MIN1', 'coordenacao', '2026-05-20');
  assert.equal(kpisCoord.totalStudents, 1);
  assert.equal(kpisCoord.projectsAtRiskOrUnthemed, 1);
  assert.equal(kpisCoord.convokedWithoutAttendance, 1);
  assert.equal(kpisCoord.overdueFollowUps, 1);
  assert.equal(kpisCoord.dietaryAlertsCount, 1);

  const kpisMentor = computeKpis(dataset, '1MIN1', 'mentor', '2026-05-20');
  // Restricted overdue record should not leak into mentor KPI count
  assert.equal(kpisMentor.overdueFollowUps, 0);
});

test('filterStudents matches by RA, club, olympiad, and interest', () => {
  assert.equal(
    filterStudents([sampleStudent], {
      classFilter: 'ALL',
      searchQuery: 'obmep',
      interestFilter: 'ALL',
      onlyWithAlerts: false,
    }).length,
    1
  );
  assert.equal(
    filterStudents([sampleStudent], {
      classFilter: '3MIN1',
      searchQuery: '',
      interestFilter: 'ALL',
      onlyWithAlerts: false,
    }).length,
    0
  );
});

test('normalizeLegacyTerm fixes bilingual duplicates and typos from 2026 spreadsheets', () => {
  assert.equal(normalizeLegacyTerm('Moda'), 'Moda & Design');
  assert.equal(normalizeLegacyTerm('Fashion'), 'Moda & Design');
  assert.equal(normalizeLegacyTerm('Commnications'), 'Comunicação');
  assert.equal(normalizeLegacyTerm('Achitecture'), 'Arquitetura');
});
