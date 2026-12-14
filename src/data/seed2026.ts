import type {
  AcademicMilestone,
  AuditLog,
  ClassCode,
  ClassInfo,
  EtlAnomaly,
  HealthCareAlert,
  HubDataset,
  LegacyLink,
  MilestoneStatus,
  PeiRecord,
  Student,
  SupportPlan,
  SupportStatus,
  TimelineRecord,
} from '../types/pedagogical';

export const NORMALIZED_INTERESTS = [
  'Engenharia',
  'Medicina & Saúde',
  'Business & Economia',
  'Direito & RI',
  'Arquitetura',
  'Comunicação',
  'Moda & Design',
  'Artes & Cinema',
  'Ciência da Computação',
  'Psicologia',
] as const;

export const NORMALIZED_CLUBS = [
  'Clube de Robótica',
  'MUN (Simulação ONU)',
  'Clube de Debate',
  'Jornal Escolar',
  'Voluntariado Social',
  'Orquestra & Música',
  'Empreendedorismo Jovem',
  'Clube de Astronomia',
  'Teatro & Improviso',
  'Atletismo & Vôlei',
] as const;

export const NORMALIZED_OLYMPIADS = [
  'OBMEP',
  'Canguru de Matemática',
  'OBB (Biologia)',
  'Olimpíada de Português',
  'OBF (Física)',
  'OBQ (Química)',
  'ONHB (História)',
] as const;

const FIRST_NAMES = [
  'Helena', 'Arthur', 'Laura', 'Gabriel', 'Manuela', 'Rafael', 'Valentina', 'Lucas',
  'Sophia', 'Pedro', 'Alice', 'Matheus', 'Isabela', 'Enzo', 'Beatriz', 'Bernardo',
  'Clara', 'Henrique', 'Cecília', 'Miguel', 'Giovanna', 'Felipe', 'Luiza', 'Gustavo',
  'Mariana', 'Davi', 'Lívia', 'João', 'Julia', 'Bruno', 'Carolina', 'Eduardo',
  'Melissa', 'Daniel', 'Catarina', 'Thiago', 'Nicole', 'Caio', 'Lorena', 'Vinícius',
  'Camila', 'Diego', 'Fernanda', 'Leonardo', 'Rafaela', 'André', 'Yasmin', 'Rodrigo',
  'Esther', 'Samuel', 'Bianca', 'Murilo', 'Sara', 'Heitor', 'Letícia', 'Ian',
  'Rebeca', 'Otávio', 'Bárbara', 'Nicolas', 'Vitória', 'Lorenzo', 'Amanda', 'Theo',
  'Marina', 'Benício', 'Agatha', 'Joaquim', 'Heloísa', 'Francisco', 'Elisa', 'Antônio',
  'Maitê', 'Augusto', 'Stella', 'Pietro', 'Alana', 'Vicente', 'Natália', 'Lucca',
  'Clarice', 'Igor', 'Isabelly', 'Renan', 'Olívia', 'Fábio', 'Maya', 'Cauã',
  'Emilly', 'Erick', 'Luna', 'Danilo', 'Nina',
];

const LAST_NAMES = [
  'Vasconcelos', 'Almeida', 'Ferreira', 'Monteiro', 'Ribeiro', 'Carvalho', 'Nogueira', 'Oliveira',
  'Mendes', 'Teixeira', 'Azevedo', 'Cavalcanti', 'Borges', 'Silveira', 'Machado', 'Duarte',
  'Barros', 'Correia', 'Andrade', 'Pinto', 'Tavares', 'Peixoto', 'Moreira', 'Campos',
  'Vieira', 'Batista', 'Rocha', 'Cardoso', 'Siqueira', 'Fonseca', 'Guedes', 'Lacerda',
  'Bittencourt', 'Moura', 'Ramos', 'Freitas', 'Rezende', 'Prado', 'Farias', 'Queiroz',
];

const MENTORS: Record<ClassCode, string> = {
  '1MIN1': 'Profa. Camila Nogueira',
  '2MIN1': 'Prof. Marcelo Tavares',
  '2MIN2': 'Profa. Renata Figueiredo',
  '3MIN1': 'Prof. Henrique Bastos',
  'SEM_TURMA': 'Não informado',
};

const SUPERVISORS = [
  'Profa. Ana Luíza Rocha',
  'Prof. Carlos Eduardo Lima',
  'Profa. Beatriz Faria',
  'Prof. Rodrigo Peixoto',
  'Profa. Juliana Moura',
  'Prof. André Siqueira',
];

const PP_TOPICS = [
  'Guia interativo de sustentabilidade urbana para adolescentes',
  'Protótipo de aplicativo para rotina de estudos de alunos MYP',
  'Documentário curto sobre arquitetura modernista paulistana',
  'Coleção cápsula de moda circular com tecidos reaproveitados',
  'Podcast sobre saúde mental e desempenho esportivo juvenil',
  'Horta hidropônica automatizada com sensores de baixo custo',
  'Manual ilustrado de primeiros socorros para ambientes escolares',
  'Composição de trilha sonora original para curta-metragem',
];

const EE_SUBJECTS = [
  'Mathematics AA',
  'Biology',
  'Economics',
  'History',
  'English B',
  'Visual Arts',
  'Chemistry',
  'Psychology',
  'Physics',
  'Global Politics',
];

const EE_TOPICS = [
  'Impacto de microcrédito digital em pequenas economias locais',
  'Eficiência de biofilmes biodegradáveis na conservação de alimentos',
  'Modelagem matemática de congestionamento em corredores urbanos',
  'Representação da identidade nacional na arquitetura pós-1960',
  'Efeitos da privação de sono na consolidação de memória adolescente',
  'Catalisadores naturais na redução de resíduos industriais',
  'Políticas públicas de transição energética no Mercosul',
  'Análise comparativa de algoritmos de compressão de imagem',
];

const CAS_THEMES = [
  'Oficina semanal de alfabetização digital para idosos',
  'Monitoria de matemática e torneio beneficente interclasses',
  'Coletivo de artes visuais + mutirão ambiental no parque local',
  'Clube de corrida solidária e organização do festival cultural',
  'Mediação de leitura em biblioteca comunitária e teatro escolar',
];

const SUPPORT_SUBJECTS = [
  'Math AA',
  'Math AI',
  'Chemistry',
  'Physics',
  'Biology',
  'English B',
  'Português',
  'Economics',
];

const DIETARY_DESCS = [
  'Alergia severa a amendoim e castanhas (porta caneta de adrenalina na enfermaria).',
  'Intolerância à lactose — solicitar opção sem derivados de leite em saídas pedagógicas.',
  'Doença celíaca confirmada — restrição rigorosa a glúten e contaminação cruzada.',
  'Restrição alimentar religiosa (alimentação Kosher / sem carne suína).',
  'Alergia a frutos do mar e crustáceos — atenção em eventos externos.',
  'Restrição vegetariana estrita registrada pela família para viagens de campo.',
];

const CARE_DESCS = [
  'Acompanhamento psicopedagógico externo quinzenal; alinhar prazos em semanas de simulado.',
  'Transição familiar recente; monitorar engajamento emocional nas conversas de mentoria.',
  'Sinalização de ansiedade em avaliações orais; priorizar feedback prévio individual.',
  'Retorno recente de afastamento médico; combinar plano gradual de entregas.',
];

const LEGACY_CATEGORIES: LegacyLink['category'][] = [
  'Conversa com Mentor',
  'Reunião com Família',
  'College Meeting',
  'CAS',
  'Ocorrência',
  'PEI',
];

export const REFERENCE_TODAY = '2026-05-18';

function createClassDistribution(): { classCode: ClassCode; count: number; stage: 'MYP' | 'DP'; legacyDocs: number }[] {
  return [
    { classCode: '1MIN1', count: 26, stage: 'MYP', legacyDocs: 104 },
    { classCode: '2MIN1', count: 22, stage: 'DP', legacyDocs: 103 },
    { classCode: '2MIN2', count: 22, stage: 'DP', legacyDocs: 102 },
    { classCode: '3MIN1', count: 23, stage: 'DP', legacyDocs: 117 },
  ];
}

export function generateSeedDataset2026(): HubDataset {
  const dist = createClassDistribution();

  const classes: ClassInfo[] = dist.map((d) => ({
    id: d.classCode,
    code: d.classCode,
    label: d.stage === 'MYP' ? `${d.classCode} · 1ª Série (MYP)` : `${d.classCode} · ${d.classCode.startsWith('2') ? '2ª' : '3ª'} Série (DP)`,
    programStage: d.stage,
    leadMentor: MENTORS[d.classCode],
    studentCount: d.count,
    legacyDocsCount: d.legacyDocs,
  }));

  const students: Student[] = [];
  const milestones: AcademicMilestone[] = [];
  const supportPlans: SupportPlan[] = [];
  const peiRecords: Record<string, PeiRecord> = {};
  const timelineRecords: TimelineRecord[] = [];
  const alerts: HealthCareAlert[] = [];
  const legacyLinks: LegacyLink[] = [];

  let globalIndex = 0;

  for (const group of dist) {
    const groupStudentIds: string[] = [];

    for (let i = 0; i < group.count; i++) {
      const idx = globalIndex;
      globalIndex += 1;
      const num = idx + 1;
      const studentId = `stu_${String(num).padStart(2, '0')}`;
      const raCode = `RA26${String(num).padStart(3, '0')}`;
      const firstName = FIRST_NAMES[idx % FIRST_NAMES.length];
      const lastName1 = LAST_NAMES[(idx * 3 + 5) % LAST_NAMES.length];
      const lastName2 = LAST_NAMES[(idx * 7 + 11) % LAST_NAMES.length];
      const fullName = `${firstName} ${lastName1}${idx % 3 === 0 ? ` ${lastName2}` : ''}`;
      const emailSlug = `${firstName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}.${raCode.toLowerCase()}`;
      const institutionalEmail = `${emailSlug}@colegioib.edu.br`;

      const interest1 = NORMALIZED_INTERESTS[idx % NORMALIZED_INTERESTS.length];
      const interest2 = NORMALIZED_INTERESTS[(idx * 3 + 2) % NORMALIZED_INTERESTS.length];
      const areasOfInterest = interest1 === interest2 ? [interest1] : [interest1, interest2];

      const clubs =
        idx % 4 === 0
          ? [NORMALIZED_CLUBS[idx % NORMALIZED_CLUBS.length], NORMALIZED_CLUBS[(idx + 3) % NORMALIZED_CLUBS.length]]
          : [NORMALIZED_CLUBS[idx % NORMALIZED_CLUBS.length]];

      const olympiads =
        idx % 3 === 0
          ? [NORMALIZED_OLYMPIADS[idx % NORMALIZED_OLYMPIADS.length], NORMALIZED_OLYMPIADS[(idx + 2) % NORMALIZED_OLYMPIADS.length]]
          : idx % 2 === 0
            ? [NORMALIZED_OLYMPIADS[idx % NORMALIZED_OLYMPIADS.length]]
            : [];

      const hasPei = idx % 11 === 1;
      const hasDietaryAlert = idx % 7 === 2;
      const hasCareAlert = idx % 9 === 3;
      const councilAlert = idx % 8 === 4;
      const hasMailtoInSource = num !== 93; // Exactly 92 students with mailto: RA extracted, 1 regularized

      const student: Student = {
        id: studentId,
        raCode,
        fullName,
        institutionalEmail,
        classCode: group.classCode,
        programStage: group.stage,
        academicYear: 2026,
        status: 'ativo',
        areasOfInterest,
        clubs,
        olympiads,
        hasPei,
        hasDietaryAlert,
        hasCareAlert,
        councilAlert,
        councilSummary: councilAlert
          ? 'Conselho do 1º trimestre apontou queda em avaliações somativas e recomendou acompanhamento semanal.'
          : 'Desempenho consistente no 1º trimestre; boa participação nas aulas e projetos.',
        hasMailtoInSource,
      };

      students.push(student);
      groupStudentIds.push(studentId);

      // Academic Milestones by Program Stage (MYP -> Personal Project; DP -> CAS + Extended Essay)
      const statusCycle: MilestoneStatus[] = [
        'em_andamento',
        'tema_definido',
        'nao_iniciado',
        'atencao',
        'concluido',
      ];
      const primaryStatus = statusCycle[(idx * 2 + i) % statusCycle.length];

      if (group.stage === 'MYP') {
        milestones.push({
          id: `ms_pp_${studentId}`,
          studentId,
          classCode: group.classCode,
          type: 'personal_project',
          subjectArea: areasOfInterest[0],
          titleOrTopic:
            primaryStatus === 'nao_iniciado'
              ? 'Tema ainda não formalizado'
              : PP_TOPICS[idx % PP_TOPICS.length],
          supervisorName: SUPERVISORS[idx % SUPERVISORS.length],
          stageStatus: primaryStatus,
          nextDeadline: primaryStatus === 'atencao' ? '2026-05-22' : '2026-06-18',
          notes:
            primaryStatus === 'nao_iniciado'
              ? 'Agendar conversa individual com mentor para definição do produto final.'
              : primaryStatus === 'atencao'
                ? 'Diário de processo atrasado em 2 semanas; revisão necessária.'
                : 'Critérios A e B alinhados com supervisor.',
        });
      } else {
        const eeStatus = statusCycle[(idx + 2) % statusCycle.length];
        const casStatus = statusCycle[(idx + 4) % statusCycle.length];

        milestones.push({
          id: `ms_ee_${studentId}`,
          studentId,
          classCode: group.classCode,
          type: 'extended_essay',
          subjectArea: EE_SUBJECTS[idx % EE_SUBJECTS.length],
          titleOrTopic:
            eeStatus === 'nao_iniciado'
              ? 'Pergunta de pesquisa pendente'
              : EE_TOPICS[idx % EE_TOPICS.length],
          supervisorName: SUPERVISORS[(idx + 1) % SUPERVISORS.length],
          stageStatus: eeStatus,
          nextDeadline: group.classCode === '3MIN1' ? '2026-06-05' : '2026-08-20',
          notes:
            eeStatus === 'atencao'
              ? 'Primeira versão (RPPF 1) pendente de revisão metodológica.'
              : eeStatus === 'nao_iniciado'
                ? 'Aguardando aprovação de orientador e recorte da Research Question.'
                : 'Levantamento bibliográfico validado na última sessão.',
        });

        milestones.push({
          id: `ms_cas_${studentId}`,
          studentId,
          classCode: group.classCode,
          type: 'cas',
          subjectArea: 'Criatividade, Atividade e Serviço',
          titleOrTopic:
            casStatus === 'nao_iniciado'
              ? 'Projeto CAS sem proposta registrada'
              : CAS_THEMES[idx % CAS_THEMES.length],
          supervisorName: MENTORS[group.classCode],
          stageStatus: casStatus,
          nextDeadline: '2026-06-30',
          notes:
            casStatus === 'atencao'
              ? 'Faltam reflexões de evidência no portfólio CAS.'
              : 'Experiências equilibradas entre os três eixos do programa.',
        });
      }

      // Support Plans (intentionally leave a few councilAlert students WITHOUT support for Pedagogical Radar!)
      const needsSupport = idx % 3 === 0 || (councilAlert && idx % 16 !== 4);
      if (needsSupport) {
        const supportStatusCycle: SupportStatus[] = [
          'convocado',
          'nao_frequenta',
          'voluntario',
          'concluido',
        ];
        const spStatus = supportStatusCycle[idx % supportStatusCycle.length];
        supportPlans.push({
          id: `sp_${studentId}_1`,
          studentId,
          classCode: group.classCode,
          subject: SUPPORT_SUBJECTS[idx % SUPPORT_SUBJECTS.length],
          status: spStatus,
          attendanceRate:
            spStatus === 'nao_frequenta' ? 20 : spStatus === 'convocado' ? 88 : spStatus === 'concluido' ? 100 : 76,
          hasPei,
          legacyDocUrl: `https://docs.google.com/document/d/legacy-apoio-${raCode.toLowerCase()}`,
        });
      }

      // PEI restricted record
      if (hasPei) {
        peiRecords[studentId] = {
          studentId,
          peiSummary:
            'Plano Educacional Individualizado ativo (2026): laudo psicopedagógico homologado pela Orientação. Requer ampliação de 25% no tempo de avaliações formais e checagem de enunciados extensos.',
          accommodations:
            'Tempo adicional (+25%), sala de apoio silenciosa em simulados IB e entregas parciais semanais no projeto.',
          lastReviewDate: '2026-03-14',
        };
      }

      // Health & Care Alerts
      if (hasDietaryAlert) {
        const isReligious = idx % 14 === 2;
        alerts.push({
          id: `al_diet_${studentId}`,
          studentId,
          studentName: fullName,
          classCode: group.classCode,
          alertType: isReligious ? 'restricao_religiosa' : 'alergia_alimentar',
          description: DIETARY_DESCS[idx % DIETARY_DESCS.length],
          severity: isReligious ? 'info' : idx % 21 === 2 ? 'critico' : 'atencao',
          visibilityLevel: 'geral',
        });
      }

      if (hasCareAlert) {
        const isEmotional = idx % 18 === 3;
        alerts.push({
          id: `al_care_${studentId}`,
          studentId,
          studentName: fullName,
          classCode: group.classCode,
          alertType: isEmotional ? 'alerta_emocional' : 'acompanhamento_especial',
          description: CARE_DESCS[idx % CARE_DESCS.length],
          severity: isEmotional ? 'critico' : 'atencao',
          visibilityLevel: isEmotional ? 'restrito_coordenacao' : 'mentoria',
        });
      }

      // Timeline records (initial 2026 migration + active mentoring/council/college records)
      timelineRecords.push({
        id: `tl_init_${studentId}`,
        studentId,
        classCode: group.classCode,
        authorUid: 'system_etl',
        authorName: MENTORS[group.classCode],
        category: 'class_council',
        occurredAt: '2026-03-28',
        summary: `Importação Inicial 2026 — Conselho do 1º Trimestre: ${student.councilSummary}`,
        actionItems: councilAlert
          ? 'Monitorar frequência nos apoios acadêmicos e alinhar retorno com família.'
          : 'Manter incentivo à participação em clubes e olimpíadas.',
        followUpDate: councilAlert ? '2026-05-08' : '2026-06-15',
        followUpStatus: councilAlert ? 'aberto' : 'resolvido',
        visibilityLevel: 'geral',
      });

      if (idx % 2 === 0) {
        const isOverdue = idx % 6 === 0;
        timelineRecords.push({
          id: `tl_mentor_${studentId}`,
          studentId,
          classCode: group.classCode,
          authorUid: 'mentor_seed',
          authorName: MENTORS[group.classCode],
          category: group.classCode === '3MIN1' && idx % 4 === 0 ? 'college_meeting' : 'mentor_chat',
          occurredAt: '2026-04-24',
          summary:
            group.classCode === '3MIN1' && idx % 4 === 0
              ? `Revisão da short-list de universidades em ${areasOfInterest[0]} e calendário de essays para Early Action.`
              : `Conversa 1:1 sobre organização semanal, metas em ${areasOfInterest[0]} e andamento do projeto da série.`,
          actionItems:
            group.classCode === '3MIN1'
              ? 'Entregar rascunho do Personal Statement na próxima sessão.'
              : 'Consolidar cronograma de entregas até a próxima mentoria.',
          followUpDate: isOverdue ? '2026-05-10' : '2026-05-29',
          followUpStatus: isOverdue ? 'aberto' : 'em_progresso',
          visibilityLevel: 'mentoria',
        });
      }

      if (idx % 5 === 0) {
        timelineRecords.push({
          id: `tl_fam_${studentId}`,
          studentId,
          classCode: group.classCode,
          authorUid: 'coord_seed',
          authorName: 'Coord. Patrícia Duarte',
          category: 'family_meeting',
          occurredAt: '2026-04-16',
          summary:
            'Reunião de alinhamento com responsáveis sobre rotina de estudos em casa, expectativas do IB e bem-estar.',
          actionItems: 'Enviar devolutiva quinzenal sobre assiduidade nos plantões.',
          followUpDate: idx % 10 === 0 ? '2026-05-05' : '2026-06-02',
          followUpStatus: idx % 10 === 0 ? 'em_progresso' : 'resolvido',
          visibilityLevel: 'mentoria',
        });
      }

      if (idx % 13 === 0) {
        timelineRecords.push({
          id: `tl_inc_${studentId}`,
          studentId,
          classCode: group.classCode,
          authorUid: 'coord_seed',
          authorName: 'Coord. Patrícia Duarte',
          category: 'incident',
          occurredAt: '2026-05-04',
          summary:
            'Registro sigiloso de orientação disciplinar referente a atrasos recorrentes e mediação de convivência.',
          actionItems: 'Acompanhamento reservado com Orientação Educacional e responsáveis.',
          followUpDate: '2026-05-14',
          followUpStatus: 'aberto',
          visibilityLevel: 'restrito_coordenacao',
        });
      }
    }

    // Generate EXACT count of legacy Google Docs links for this class group (104 / 103 / 102 / 117 => Total 426)
    for (let docIdx = 0; docIdx < group.legacyDocs; docIdx++) {
      const targetStudentId = groupStudentIds[docIdx % groupStudentIds.length];
      const cat = LEGACY_CATEGORIES[(docIdx + group.count) % LEGACY_CATEGORIES.length];
      const linkNum = docIdx + 1;
      legacyLinks.push({
        id: `leg_${group.classCode}_${linkNum}`,
        studentId: targetStudentId,
        classCode: group.classCode,
        category: cat,
        title: `${cat} — Histórico 2025/2026 (#${String(linkNum).padStart(3, '0')})`,
        googleDocUrl: `https://docs.google.com/document/d/1IB2026_${group.classCode}_${String(linkNum).padStart(3, '0')}/edit`,
        migratedAt: '2026-03-01',
      });
    }
  }

  const auditLogs: AuditLog[] = [
    {
      id: 'aud_01',
      actorUid: 'coord_seed',
      actorName: 'Coord. Patrícia Duarte',
      actorRole: 'coordenacao',
      action: 'IMPORTACAO_ETL_2026',
      targetType: 'sistema',
      targetId: 'batch_2026_01',
      details: 'Migração auditada de 93 estudantes, 4 turmas e 426 hiperlinks legados do Google Docs.',
      timestamp: '2026-05-18 08:15',
    },
    {
      id: 'aud_02',
      actorUid: 'coord_seed',
      actorName: 'Coord. Patrícia Duarte',
      actorRole: 'coordenacao',
      action: 'CONSULTA_PEI_RESTRITO',
      targetType: 'pei_record',
      targetId: 'stu_02',
      details: 'Visualização de resumo clínico de PEI para preparação de Conselho de Classe.',
      timestamp: '2026-05-18 09:02',
    },
    {
      id: 'aud_03',
      actorUid: 'mentor_seed',
      actorName: 'Prof. Henrique Bastos',
      actorRole: 'mentor',
      action: 'NOVO_REGISTRO_TIMELINE',
      targetType: 'timeline_record',
      targetId: 'tl_mentor_stu_71',
      details: 'Registro de College Meeting vinculado à turma 3MIN1 (visibilidade: Mentoria).',
      timestamp: '2026-05-18 09:20',
    },
  ];

  const etlAnomalies: EtlAnomaly[] = [
    {
      id: 'anom_01',
      sourceSheet: '1MIN1_2026.xlsx',
      cellRef: 'A1',
      category: 'Coluna Vazia',
      rawValue: 'Cabeçalho anômalo + Coluna 1 / Column 16 vazias',
      normalizedValue: 'Removidas colunas fantasmas; chave primária vinculada a ra_code',
      status: 'Saneado',
    },
    {
      id: 'anom_02',
      sourceSheet: '1MIN1 / 2MIN1 / 3MIN1',
      cellRef: 'Col. F (Interesses)',
      category: 'Taxonomia',
      rawValue: '"Moda" e "Fashion" em séries distintas',
      normalizedValue: 'Moda & Design',
      status: 'Saneado',
    },
    {
      id: 'anom_03',
      sourceSheet: '2MIN1_2MIN2_2026.xlsx',
      cellRef: 'F19',
      category: 'Taxonomia',
      rawValue: '"Commnications"',
      normalizedValue: 'Comunicação',
      status: 'Saneado',
    },
    {
      id: 'anom_04',
      sourceSheet: '3MIN1_2026.xlsx',
      cellRef: 'F11',
      category: 'Taxonomia',
      rawValue: '"Achitecture"',
      normalizedValue: 'Arquitetura',
      status: 'Saneado',
    },
    {
      id: 'anom_05',
      sourceSheet: '3MIN1_2026.xlsx',
      cellRef: 'A24 (RA26093)',
      category: 'Identificador',
      rawValue: 'Nome sem hiperlink mailto: (92/93 extraídos automaticamente)',
      normalizedValue: 'RA26093 atribuído manualmente e validado com secretaria',
      status: 'Revisão Manual',
    },
    {
      id: 'anom_06',
      sourceSheet: '2MIN1_2MIN2_2026.xlsx',
      cellRef: 'I31 (Doc Link)',
      category: 'Hiperlink',
      rawValue: 'Link de Conversa com Mentor apontava para rótulo de outro estudante',
      normalizedValue: 'Sinalizado na conferência pré-migração e corrigido no destino',
      status: 'Revisão Manual',
    },
  ];

  return {
    classes,
    students,
    milestones,
    supportPlans,
    peiRecords,
    timelineRecords,
    alerts,
    legacyLinks,
    auditLogs,
    etlAnomalies,
  };
}

export const SUPABASE_SQL_SCHEMA = `-- Mentoria360 — Schema Relacional PostgreSQL / Supabase (com RLS LGPD)
CREATE TYPE program_stage AS ENUM ('MYP', 'DP');
CREATE TYPE staff_role AS ENUM ('coordenacao', 'mentor', 'professor', 'apoio_eventos');
CREATE TYPE milestone_type AS ENUM ('personal_project', 'cas', 'extended_essay');
CREATE TYPE milestone_status AS ENUM ('nao_iniciado', 'tema_definido', 'em_andamento', 'atencao', 'concluido');
CREATE TYPE support_status AS ENUM ('convocado', 'voluntario', 'nao_frequenta', 'concluido');
CREATE TYPE timeline_category AS ENUM ('mentor_chat', 'family_meeting', 'college_meeting', 'class_council', 'incident', 'observation');
CREATE TYPE visibility_level AS ENUM ('geral', 'mentoria', 'restrito_coordenacao');

CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL CHECK (code IN ('1MIN1', '2MIN1', '2MIN2', '3MIN1')),
  program_stage program_stage NOT NULL,
  lead_mentor_id UUID,
  academic_year INT NOT NULL DEFAULT 2026
);

CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ra_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  institutional_email TEXT UNIQUE NOT NULL,
  class_id UUID NOT NULL REFERENCES classes(id),
  academic_year INT NOT NULL DEFAULT 2026,
  status TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'transferido')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE academic_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  type milestone_type NOT NULL,
  subject_area TEXT,
  title_or_topic TEXT,
  supervisor_name TEXT,
  stage_status milestone_status NOT NULL DEFAULT 'nao_iniciado',
  next_deadline DATE,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE support_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  status support_status NOT NULL,
  has_pei BOOLEAN NOT NULL DEFAULT false,
  pei_summary TEXT, -- Isolado via política RLS / view restrita
  legacy_doc_url TEXT
);

CREATE TABLE timeline_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  author_id UUID NOT NULL,
  category timeline_category NOT NULL,
  occurred_at DATE NOT NULL DEFAULT CURRENT_DATE,
  summary TEXT NOT NULL,
  action_items TEXT,
  follow_up_date DATE,
  follow_up_status TEXT NOT NULL DEFAULT 'aberto' CHECK (follow_up_status IN ('aberto', 'em_progresso', 'resolvido')),
  visibility_level visibility_level NOT NULL DEFAULT 'mentoria',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE health_and_care_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('alergia_alimentar', 'restricao_religiosa', 'acompanhamento_especial', 'alerta_emocional')),
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'atencao', 'critico')),
  visibility_level visibility_level NOT NULL DEFAULT 'geral'
);

CREATE TABLE legacy_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  google_doc_url TEXT NOT NULL,
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL,
  actor_role staff_role NOT NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ativar Row Level Security (RLS) em todas as tabelas sensíveis
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE timeline_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_and_care_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
`;

export const PYTHON_ETL_SCRIPT = `"""
Mentoria360 — Script ETL de Saneamento e Auditoria das 3 Planilhas 2026
Extrai 93 estudantes, 92 chaves mailto: (RA) e 426 hiperlinks do Google Docs.
"""
import re
import openpyxl
from pathlib import Path

TAXONOMY_FIXES = {
    "moda": "Moda & Design",
    "fashion": "Moda & Design",
    "commnications": "Comunicação",
    "communications": "Comunicação",
    "achitecture": "Arquitetura",
    "architecture": "Arquitetura",
}

def extract_ra_from_mailto(hyperlink: str | None) -> tuple[str | None, str | None]:
    if not hyperlink or not hyperlink.lower().startswith("mailto:"):
        return None, None
    email = hyperlink.replace("mailto:", "").strip()
    match = re.search(r"(ra\\d+)", email, re.IGNORECASE)
    return (match.group(1).upper() if match else None), email

def normalize_interest(raw_value: str) -> str:
    key = raw_value.strip().lower()
    return TAXONOMY_FIXES.get(key, raw_value.strip())

def audit_workbook(path: Path, class_code: str) -> dict:
    wb = openpyxl.load_workbook(path, data_only=False)
    ws = wb.active
    students, legacy_links, anomalies = [], [], []

    for row_idx in range(2, ws.max_row + 1):
        name_cell = ws.cell(row=row_idx, column=1)
        if not name_cell.value:
            continue
        href = name_cell.hyperlink.target if name_cell.hyperlink else None
        ra, email = extract_ra_from_mailto(href)
        if not ra:
            anomalies.append({"sheet": path.name, "cell": f"A{row_idx}", "issue": "Falta mailto:/RA"})
        students.append({"ra_code": ra, "full_name": str(name_cell.value).strip(), "email": email, "class_code": class_code})

        for col_idx in range(2, ws.max_column + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            if cell.hyperlink and "docs.google.com" in cell.hyperlink.target:
                legacy_links.append({
                    "student": name_cell.value,
                    "column": ws.cell(row=1, column=col_idx).value,
                    "url": cell.hyperlink.target,
                })
    return {"students": students, "legacy_links": legacy_links, "anomalies": anomalies}
`;
