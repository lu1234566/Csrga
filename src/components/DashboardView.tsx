import { getTodayIso } from '../lib/schoolDate';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  PenLine,
  Search,
  ShieldAlert,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  AcademicMilestone,
  ClassCode,
  HubDataset,
  StaffRole,
  Student,
} from '../types/pedagogical';
import {
  canAccessFullDirectory,
  canViewAlert,
  canViewPeiFlag,
  computeKpis,
  filterStudents,
  getAllowedTimelineCategoriesForRole,
  MILESTONE_STATUS_LABELS,
} from '../lib/pedagogicalLogic';
import { NORMALIZED_INTERESTS } from '../data/seed2026';

type QuickPreset = 'all' | 'urgent' | 'project_risk' | 'support_risk' | 'pei' | 'dietary';

interface DashboardViewProps {
  dataset: HubDataset;
  compact?: boolean;
  activeRole: StaffRole;
  classFilter: ClassCode | 'ALL';
  onClassFilterChange: (value: ClassCode | 'ALL') => void;
  onSelectStudent: (student: Student) => void;
  onQuickLogStudent: (student: Student) => void;
  onJumpToRadar: () => void;
  onJumpToKanban: () => void;
}

const AVATAR_TONES: Record<ClassCode, string> = {
  '1MIN1': 'bg-sky-50 text-sky-800 border-sky-200/80',
  '2MIN1': 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
  '2MIN2': 'bg-slate-100 text-slate-800 border-slate-200',
  '3MIN1': 'bg-blue-50 text-blue-900 border-blue-200/80',
  'SEM_TURMA': 'bg-amber-50 text-amber-900 border-amber-200',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function renderMilestoneProgress(ms: AcademicMilestone) {
  const config: Record<
    AcademicMilestone['stageStatus'],
    { filled: number; barColor: string; textColor: string; Icon: React.FC<{ className?: string }> }
  > = {
    nao_iniciado: { filled: 1, barColor: 'bg-amber-500', textColor: 'text-amber-800', Icon: Clock },
    tema_definido: { filled: 2, barColor: 'bg-slate-500', textColor: 'text-slate-700', Icon: Clock },
    em_andamento: { filled: 3, barColor: 'bg-blue-600', textColor: 'text-blue-800', Icon: Clock },
    atencao: { filled: 3, barColor: 'bg-red-600', textColor: 'text-red-700', Icon: AlertTriangle },
    concluido: { filled: 5, barColor: 'bg-emerald-600', textColor: 'text-emerald-700', Icon: CheckCircle2 },
  };
  const state = config[ms.stageStatus];
  const Icon = state.Icon;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs">
        <span className="font-medium text-slate-800">
          {ms.type === 'personal_project'
            ? 'Personal Project'
            : ms.type === 'extended_essay'
              ? 'Extended Essay'
              : 'CAS'}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className={`inline-flex items-center gap-1 font-medium ${state.textColor}`}>
          <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
          {MILESTONE_STATUS_LABELS[ms.stageStatus]}
        </span>
      </div>
      <div className="flex items-center gap-1 w-28" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <span
            key={step}
            className={`h-1 flex-1 rounded-full ${
              step <= state.filled ? state.barColor : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  dataset,
  compact=false,
  activeRole,
  classFilter,
  onClassFilterChange,
  onSelectStudent,
  onQuickLogStudent,
  onJumpToRadar,
  onJumpToKanban,
}) => {
  const [showIndicators,setShowIndicators]=useState(false);
  const [showAdvanced,setShowAdvanced]=useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [interestFilter, setInterestFilter] = useState<string>('ALL');
  const [quickPreset, setQuickPreset] = useState<QuickPreset>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(()=>window.matchMedia('(max-width: 767px)').matches?'cards':'table');
  const [visibleLimit, setVisibleLimit] = useState(20);

  useEffect(() => {
    setVisibleLimit(20);
  }, [classFilter, searchQuery, interestFilter, quickPreset]);

  const kpis = useMemo(
    () => computeKpis(dataset, classFilter, activeRole, getTodayIso()),
    [dataset, classFilter, activeRole]
  );

  const milestoneByStudent = useMemo(() => {
    const map = new Map<string, AcademicMilestone[]>();
    for (const m of dataset.milestones) {
      const list = map.get(m.studentId) || [];
      list.push(m);
      map.set(m.studentId, list);
    }
    return map;
  }, [dataset.milestones]);

  const supportByStudent = useMemo(() => {
    const map = new Map<string, HubDataset['supportPlans']>();
    for (const sp of dataset.supportPlans) {
      const list = map.get(sp.studentId) || [];
      list.push(sp);
      map.set(sp.studentId, list);
    }
    return map;
  }, [dataset.supportPlans]);

  const legacyCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of dataset.legacyLinks) {
      map.set(l.studentId, (map.get(l.studentId) || 0) + 1);
    }
    return map;
  }, [dataset.legacyLinks]);

  const filteredStudents = useMemo(() => {
    const base = filterStudents(dataset.students, {
      classFilter,
      searchQuery,
      interestFilter,
      onlyWithAlerts: false,
    });

    if (quickPreset === 'all') return base;

    return base.filter((student) => {
      const msList = milestoneByStudent.get(student.id) || [];
      const spList = supportByStudent.get(student.id) || [];
      const hasProjectRisk = msList.some(
        (m) => m.stageStatus === 'nao_iniciado' || m.stageStatus === 'atencao'
      );
      const hasSupportRisk = spList.some((p) => p.status === 'nao_frequenta');

      if (quickPreset === 'urgent') {
        return student.councilAlert || hasSupportRisk || hasProjectRisk;
      }
      if (quickPreset === 'project_risk') return hasProjectRisk;
      if (quickPreset === 'support_risk') return hasSupportRisk;
      if (quickPreset === 'pei') return student.hasPei;
      if (quickPreset === 'dietary') return student.hasDietaryAlert;
      return true;
    });
  }, [
    dataset.students,
    classFilter,
    searchQuery,
    interestFilter,
    quickPreset,
    milestoneByStudent,
    supportByStudent,
  ]);

  const dietaryAlertsOnly = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.alerts.filter((alert) => {
      if (!canViewAlert(alert, activeRole)) return false;
      if (classFilter !== 'ALL' && alert.classCode !== classFilter) return false;
      if (!q) return true;
      return (
        alert.studentName.toLowerCase().includes(q) ||
        alert.description.toLowerCase().includes(q) ||
        alert.classCode.toLowerCase().includes(q)
      );
    });
  }, [dataset.alerts, activeRole, classFilter, searchQuery]);

  const canQuickLog = getAllowedTimelineCategoriesForRole(activeRole).length > 0;

  // Strict LGPD Isolation for Apoio / Eventos role
  if (!canAccessFullDirectory(activeRole)) {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Restrições Alimentares e Alergias para Eventos
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Modo somente leitura (LGPD). Ocorrências, PEI, histórico familiar e registros de
                mentoria estão isolados deste perfil.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {dietaryAlertsOnly.length}
              </p>
              <p className="text-xs text-slate-500">Registros alimentares ativos</p>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', '1MIN1', '2MIN1', '2MIN2', '3MIN1', 'SEM_TURMA'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onClassFilterChange(code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap shrink-0 ${
                    classFilter === code
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code === 'ALL' ? 'Todas as Turmas' : code}
                </button>
              ))}
            </div>
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="dietary-search" className="sr-only">
                Buscar restrição alimentar ou estudante
              </label>
              <input
                id="dietary-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome ou alergia..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Estudante</th>
                  <th className="py-3 px-4">Turma</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Severidade</th>
                  <th className="py-3 px-4">Orientação para Eventos / Saídas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dietaryAlertsOnly.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {alert.studentName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                      {alert.classCode}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {alert.alertType === 'alergia_alimentar'
                        ? 'Alergia alimentar'
                        : 'Restrição religiosa'}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          alert.severity === 'critico'
                            ? 'text-red-700'
                            : alert.severity === 'atencao'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }
                      >
                        {alert.severity === 'critico'
                          ? 'Crítico'
                          : alert.severity === 'atencao'
                            ? 'Atenção'
                            : 'Informativo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{alert.description}</td>
                  </tr>
                ))}
                {dietaryAlertsOnly.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Nenhuma restrição alimentar encontrada com os filtros atuais.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  const displayedStudents = filteredStudents.slice(0, visibleLimit);
  const hasMore = filteredStudents.length > visibleLimit;

  return (
    <div className="space-y-5">
      {/* Contextual Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Painel de Turmas</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Clique em qualquer estudante para abrir a Ficha 360° ou use Registrar para anotar uma
            conversa em segundos.
          </p>
        </div>
        {!compact&&<span className="text-xs font-mono text-slate-500 tabular-nums">
          {dataset.sourceInfo ? `${dataset.sourceInfo.documentLinks} links de origem (${dataset.legacyLinks.length} associados)` : `${dataset.legacyLinks.length} links demonstrativos`}
        </span>}
      </div>

      {dataset.sourceMode === 'local' && <p className="text-xs text-slate-600 rounded bg-blue-50 p-3">Dados das planilhas de 2026. A ficha Origem contém os textos originais. Indicadores de risco, presença e prazos contam apenas registros estruturados nesta sessão; zero não significa ausência de pendências.</p>}
      {compact&&<button type="button" className="notebook-secondary" aria-expanded={showIndicators} onClick={()=>setShowIndicators(!showIndicators)}>{showIndicators?'Ocultar indicadores':'Ver indicadores pedagógicos'}</button>}
      {/* KPI Strip — Clean Single-Elevation Interactive Summary */}
      {(!compact||showIndicators)&&<section
        aria-label="Indicadores pedagógicos"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setQuickPreset('all')}
          className={`p-5 flex flex-col justify-between text-left transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
            quickPreset === 'all' ? 'bg-slate-50/70' : 'hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">{dataset.sourceMode === 'local' ? 'Cadastros nominais' : 'Base ativa de estudantes'}</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">
            {kpis.totalStudents}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 truncate">
            {classFilter === 'ALL'
              ? dataset.sourceMode === 'local' ? '4 turmas · 2 cadastros sem turma' : '4 turmas · 1MIN1, 2MIN1, 2MIN2, 3MIN1'
              : `Turma selecionada: ${classFilter}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setQuickPreset((curr) => (curr === 'project_risk' ? 'all' : 'project_risk'))
          }
          className={`p-5 flex flex-col justify-between text-left transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
            quickPreset === 'project_risk' ? 'bg-amber-50/70' : 'hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 truncate">
              Projetos s/ tema ou alerta
            </p>
            <span
              onClick={(e) => {
                e.stopPropagation();
                onJumpToKanban();
              }}
              className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Kanban →
            </span>
          </div>
          <p
            className="mt-2 text-3xl font-semibold font-mono tabular-nums text-amber-700"
            data-testid="kpi-projects-risk"
          >
            {kpis.projectsAtRiskOrUnthemed}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 whitespace-nowrap">
            {quickPreset === 'project_risk' ? 'Filtro ativo na tabela' : 'Clique para filtrar lista'}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setQuickPreset((curr) => (curr === 'support_risk' ? 'all' : 'support_risk'))
          }
          className={`p-5 flex flex-col justify-between text-left transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
            quickPreset === 'support_risk' ? 'bg-red-50/60' : 'hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Apoios convocados sem adesão</p>
          <p
            className="mt-2 text-3xl font-semibold font-mono tabular-nums text-red-700"
            data-testid="kpi-supports-nonadherence"
          >
            {kpis.convokedWithoutAttendance}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 whitespace-nowrap">
            {quickPreset === 'support_risk' ? 'Filtro ativo na tabela' : 'Clique para filtrar lista'}
          </p>
        </button>

        <button
          type="button"
          onClick={onJumpToRadar}
          className="p-5 flex flex-col justify-between text-left hover:bg-slate-50 transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">Encaminhamentos vencidos</p>
          <p
            className="mt-2 text-3xl font-semibold font-mono tabular-nums text-red-700"
            data-testid="kpi-overdue-followups"
          >
            {kpis.overdueFollowUps}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 whitespace-nowrap">
            Abrir no Radar Pedagógico →
          </p>
        </button>
      </section>}

      {/* Filter & Instant Search Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Class Selector */}
          {!compact&&<div
            role="group"
            aria-label="Filtrar por turma"
            className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onClassFilterChange('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap shrink-0 ${
                classFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({dataset.students.length})
            </button>
            {dataset.classes.map((cls) => (
              <button
                key={cls.code}
                type="button"
                onClick={() => onClassFilterChange(cls.code)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap shrink-0 ${
                  classFilter === cls.code
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls.code === 'SEM_TURMA' ? 'Sem turma definida' : cls.code} ({cls.studentCount})
              </button>
            ))}
          </div>}

          {/* Search + Area + Mode */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="student-search" className="sr-only">
                Buscar estudante por nome, RA, área de interesse, clube ou olimpíada
              </label>
              <input
                id="student-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nome, RA, interesse, clube ou olimpíada..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {(!compact||showAdvanced)&&<div className="w-full sm:w-48">
              <label htmlFor="interest-filter" className="sr-only">
                Filtrar por área de interesse
              </label>
              <select
                id="interest-filter"
                value={interestFilter}
                onChange={(e) => setInterestFilter(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Todas as áreas</option>
                {(dataset.sourceMode === 'local' ? Array.from(new Set(dataset.students.flatMap(s=>s.areasOfInterest))).sort((a,b)=>a.localeCompare(b,'pt-BR')) : NORMALIZED_INTERESTS).map((interest) => (
                  <option key={interest} value={interest}>
                    {interest}
                  </option>
                ))}
              </select>
            </div>}

            {compact&&<button className="notebook-secondary" type="button" aria-expanded={showAdvanced} onClick={()=>setShowAdvanced(!showAdvanced)}>{showAdvanced?'Ocultar filtros':'Mais filtros'}</button>}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Modo tabela compacta"
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tabela
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Modo cards"
                aria-pressed={viewMode === 'cards'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
            </div>
          </div>
        </div>

        {/* 1-Click Quick Focus Presets */}
        {(!compact||showAdvanced)&&<div
          role="group"
          aria-label="Filtros rápidos de atenção"
          className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="text-slate-400 font-medium mr-1">Foco rápido:</span>
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'urgent', label: 'Atenção Imediata' },
              { id: 'project_risk', label: 'Projeto s/ Tema ou Risco' },
              { id: 'support_risk', label: 'Apoio s/ Adesão' },
              ...(canViewPeiFlag(activeRole) ? [{ id: 'pei' as const, label: 'Com PEI' }] : []),
              { id: 'dietary', label: 'Restrição Alimentar' },
            ] as { id: QuickPreset; label: string }[]
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={quickPreset === preset.id}
              onClick={() => setQuickPreset(preset.id)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors duration-75 whitespace-nowrap ${
                quickPreset === preset.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>}
      </section>

      {/* Results Count + Clear */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          Mostrando{' '}
          <strong className="font-semibold text-slate-800">{displayedStudents.length}</strong> de{' '}
          <strong className="font-semibold text-slate-800">{filteredStudents.length}</strong>{' '}
          estudante(s)
        </span>
        {(searchQuery || interestFilter !== 'ALL' || quickPreset !== 'all' || (!compact&&classFilter !== 'ALL')) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setInterestFilter('ALL');
              setQuickPreset('all');
              if(!compact)onClassFilterChange('ALL');
            }}
            className="text-blue-700 hover:text-blue-900 font-medium"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Nenhum estudante encontrado para os critérios selecionados
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Ajuste a turma, o filtro rápido ou remova termos da busca.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setInterestFilter('ALL');
              setQuickPreset('all');
              if(!compact)onClassFilterChange('ALL');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Mostrar todos os estudantes
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-3.5">Estudante</th>
                  <th className="py-3 px-3">Turma</th>
                  <th className="py-3 px-3">Interesses &amp; Atividades</th>
                  <th className="py-3 px-3">Andamento do Projeto</th>
                  <th className="py-3 px-3">Sinalizações</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayedStudents.map((student) => {
                  const ms = (milestoneByStudent.get(student.id) || [])[0];
                  const supports = supportByStudent.get(student.id) || [];
                  const hasNonAdherence = supports.some((s) => s.status === 'nao_frequenta');
                  const legacyCount = legacyCountByStudent.get(student.id) || 0;
                  const signals: string[] = [];
                  if (canViewPeiFlag(activeRole) && student.hasPei) signals.push('PEI');
                  if (student.hasDietaryAlert) signals.push('Alimentar');
                  if (student.councilAlert) signals.push('Conselho');
                  if (hasNonAdherence) signals.push('Apoio');

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-blue-50/30 transition-colors duration-75"
                    >
                      <td className="py-3 px-3.5 max-w-[235px]">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(student)}
                          className="flex items-center gap-2.5 text-left group focus:outline-none max-w-full"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-8 h-8 rounded-lg border text-xs font-semibold flex items-center justify-center shrink-0 ${AVATAR_TONES[student.classCode]}`}
                          >
                            {getInitials(student.fullName)}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-medium text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                              {student.fullName}
                            </span>
                            <span className="block text-xs font-mono text-slate-500 tabular-nums">
                              {student.raCode} · {legacyCount} Docs
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-xs font-mono font-semibold text-slate-800 tabular-nums">
                          {student.classCode}
                        </div>
                        <div className="text-[11px] text-slate-500">{student.programStage}</div>
                      </td>
                      <td className="py-3 px-3 max-w-[185px]">
                        <div className="text-xs font-medium text-slate-800 truncate">
                          {student.areasOfInterest.join(' · ')}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {[...student.clubs, ...student.olympiads].join(' / ') || 'Sem clubes'}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {ms ? renderMilestoneProgress(ms) : <span className="text-xs text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {signals.length > 0 ? (
                          <div className="text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap">
                            {signals.includes('Alimentar') && (
                              <UtensilsCrossed
                                className="w-3.5 h-3.5 text-amber-700 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {(signals.includes('Conselho') || signals.includes('Apoio')) && (
                              <ShieldAlert
                                className="w-3.5 h-3.5 text-red-700 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>{signals.join(' · ')}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Regular</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canQuickLog && (
                            <button
                              type="button"
                              onClick={() => onQuickLogStudent(student)}
                              aria-label={`Registrar atendimento para ${student.fullName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                            >
                              <PenLine className="w-3 h-3" />
                              Registrar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            aria-label={`Abrir ficha 360 de ${student.fullName}`}
                            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50/80 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                          >
                            Ficha
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 tabular-nums">
                Exibindo {displayedStudents.length} de {filteredStudents.length} estudantes
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 25)}
                  className="px-3 py-1.5 font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors"
                >
                  Mostrar mais 25
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredStudents.length)}
                  className="px-3 py-1.5 font-medium text-blue-700 hover:text-blue-900"
                >
                  Ver todos ({filteredStudents.length})
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {displayedStudents.map((student) => {
              const ms = (milestoneByStudent.get(student.id) || [])[0];
              const signals: string[] = [];
              if (canViewPeiFlag(activeRole) && student.hasPei) signals.push('PEI');
              if (student.hasDietaryAlert) signals.push('Restrição alimentar');
              if (student.councilAlert) signals.push('Alerta de conselho');

              return (
                <article
                  key={student.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`w-9 h-9 rounded-lg border text-xs font-semibold flex items-center justify-center shrink-0 ${AVATAR_TONES[student.classCode]}`}
                      >
                        {getInitials(student.fullName)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">
                          {student.fullName}
                        </h3>
                        <p className="text-xs font-mono text-slate-500 tabular-nums">
                          {student.raCode} · {student.classCode} ({student.programStage})
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700">{student.areasOfInterest.join(' · ')}</p>

                    {ms && (
                      <div className="pt-3 border-t border-slate-100">
                        {renderMilestoneProgress(ms)}
                      </div>
                    )}

                    {signals.length > 0 && (
                      <p className="text-xs font-medium text-amber-800">{signals.join(' · ')}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {canQuickLog && (
                      <button
                        type="button"
                        onClick={() => onQuickLogStudent(student)}
                        aria-label={`Registrar atendimento para ${student.fullName}`}
                        className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        + Registrar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      aria-label={`Abrir ficha 360 de ${student.fullName}`}
                      className="flex-1 py-2 px-3 text-xs font-medium text-blue-700 bg-blue-50/80 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Ficha 360°
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 24)}
                className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                Carregar mais estudantes ({filteredStudents.length - displayedStudents.length} restantes)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
