import { schoolDateOffset } from '../lib/schoolDate';
import type { AcademicMilestone, ClassInfo, HubDataset, Student, TimelineRecord } from '../types/pedagogical';

export function createPresentationDataset(now = new Date()): HubDataset {
  const day = (offset: number) => schoolDateOffset(offset, now);
  const examples = [
    { name: 'Lia Horizonte', classCode: '1MIN1', stage: 'MYP', interest: 'Comunicação', council: false },
    { name: 'Theo Ipê', classCode: '2MIN1', stage: 'DP', interest: 'Matemática', council: true },
    { name: 'Nina Vale', classCode: '2MIN1', stage: 'DP', interest: 'Ciências', council: false },
    { name: 'Ravi Luar', classCode: '1MIN1', stage: 'MYP', interest: 'Artes', council: false },
  ] as const;
  const students: Student[] = examples.map((example, i) => ({
    id: `demo-student-${i+1}`, raCode: `DEMO-${i+1}`, fullName: example.name,
    institutionalEmail: `estudante-${i+1}@example.invalid`,
    classCode: example.classCode, programStage: example.stage, academicYear: Number(day(0).slice(0,4)),
    status: 'ativo', areasOfInterest: [example.interest], clubs: [], olympiads: [],
    hasPei: false, hasDietaryAlert: false, hasCareAlert: false, councilAlert: example.council,
    councilSummary: example.council ? 'Conselho sugeriu apoio em matemática após a última devolutiva.' : '', hasMailtoInSource: false,
  }));
  const classes: ClassInfo[] = [
    { id: '1MIN1', code: '1MIN1', label: '1MIN1 · 1ª Série (MYP)', programStage: 'MYP', leadMentor: 'Prof. Alex Vale', studentCount: 2, legacyDocsCount: 0 },
    { id: '2MIN1', code: '2MIN1', label: '2MIN1 · 2ª Série (DP)', programStage: 'DP', leadMentor: 'Profa. Bia Prado', studentCount: 2, legacyDocsCount: 0 },
  ];
  const timelineRecords: TimelineRecord[] = [
    { id: 'demo-lia-followup', studentId: students[0].id, classCode: '1MIN1', authorUid: 'local_mentor', authorName: 'Prof. Alex Vale',
      category: 'mentor_chat', occurredAt: day(-6), summary: 'Lia já escolheu o tema do Projeto Pessoal. Falta definir o que vai entregar na primeira etapa.',
      actionItems: 'Revisar o plano do Projeto Pessoal com a estudante.', followUpOwner: 'Prof. Alex Vale', followUpDate: day(-2), followUpStatus: 'aberto', visibilityLevel: 'geral' },
    { id: 'demo-theo-council', studentId: students[1].id, classCode: '2MIN1', authorUid: 'local_professor', authorName: 'Profa. Bia Prado',
      category: 'class_council', occurredAt: day(-4), summary: 'O conselho sugeriu apoio em matemática para revisar interpretação de enunciados.',
      actionItems: 'Combinar a primeira sessão de apoio.', followUpDate: day(0), followUpStatus: 'aberto', visibilityLevel: 'geral' },
    { id: 'demo-nina-followup', studentId: students[2].id, classCode: '2MIN1', authorUid: 'local_mentor', authorName: 'Prof. Alex Vale',
      category: 'mentor_chat', occurredAt: day(-3), summary: 'Pergunta de pesquisa do Extended Essay em revisão.',
      actionItems: 'Revisar a pergunta de pesquisa com a supervisão.', followUpOwner: 'Prof. Alex Vale', followUpDate: day(3), followUpStatus: 'em_progresso', visibilityLevel: 'geral' },
    { id: 'demo-lia-history', studentId: students[0].id, classCode: '1MIN1', authorUid: 'local_mentor', authorName: 'Prof. Alex Vale',
      category: 'mentor_chat', occurredAt: day(-10), summary: 'Tema escolhido: um guia de leitura para a biblioteca.',
      actionItems: '', followUpDate: '', followUpStatus: 'resolvido', visibilityLevel: 'geral' },
    { id: 'demo-lia-restricted', studentId: students[0].id, classCode: '1MIN1', authorUid: 'local_coordenacao', authorName: 'Coordenação (demo)',
      category: 'observation', occurredAt: day(-5), summary: 'Nota reservada fictícia para demonstrar o filtro de acesso.',
      actionItems: '', followUpDate: '', followUpStatus: 'resolvido', visibilityLevel: 'restrito_coordenacao' },
  ];
  const milestones: AcademicMilestone[] = [
    { id:'demo-pp', studentId:students[0].id, classCode:'1MIN1', type:'personal_project', subjectArea:'Comunicação',
      titleOrTopic:'Guia de leitura da biblioteca', supervisorName:'Prof. Alex Vale', stageStatus:'atencao', nextDeadline:day(2), notes:'Revisar escopo.' },
    { id:'demo-ee', studentId:students[2].id, classCode:'2MIN1', type:'extended_essay', subjectArea:'Biology',
      titleOrTopic:'Germinação sob diferentes condições de luz', supervisorName:'Profa. Bia Prado', stageStatus:'em_andamento', nextDeadline:day(7), notes:'Pergunta em revisão.' },
  ];
  const legacyLinks: HubDataset['legacyLinks'] = [
    {id:'demo-document-1',studentId:students[0].id,classCode:'1MIN1',category:'Conversa com Mentor',
      title:'Registro fictício de mentoria',googleDocUrl:'https://docs.google.com/document/d/MENTORIA360_DEMO_1/edit',migratedAt:day(-5)},
    {id:'demo-document-2',studentId:students[1].id,classCode:'2MIN1',category:'Reunião com Família',
      title:'Referência fictícia de reunião',googleDocUrl:'https://docs.google.com/document/d/MENTORIA360_DEMO_2/edit',migratedAt:day(-5)},
  ];
  const etlAnomalies: HubDataset['etlAnomalies'] = [
    {id:'demo-review-1',sourceSheet:'Planilha fictícia · DP',cellRef:'J8',category:'Hiperlink',
      rawValue:'document_name_mismatch',normalizedValue:'Revisão local',status:'Revisão Manual'},
    {id:'demo-review-2',sourceSheet:'Planilha fictícia · DP',cellRef:'B4',category:'Identificador',
      rawValue:'missing_class',normalizedValue:'Revisão local',status:'Revisão Manual'},
  ];
  const team: HubDataset['team'] = [
    { id: 'demo-coord', name: 'Coord. Patrícia Duarte', focus: 'Coordenação geral', classCodes: [], active: true },
    { id: 'demo-alex', name: 'Prof. Alex Vale', focus: 'Mentoria', classCodes: ['1MIN1'], active: true },
    { id: 'demo-bia', name: 'Profa. Bia Prado', focus: 'Mentoria', classCodes: ['2MIN1'], active: true },
  ];
  return { classes, students, milestones, timelineRecords, supportPlans: [], peiRecords: {}, alerts: [], legacyLinks, auditLogs: [], etlAnomalies, team };
}
