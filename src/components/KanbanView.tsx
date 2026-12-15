import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type {
  ClassCode,
  HubDataset,
  MilestoneStatus,
  MilestoneType,
  StaffRole,
  Student,
} from '../types/pedagogical';
import {
  canEditMilestones,
  MILESTONE_STATUS_LABELS,
  MILESTONE_TYPE_LABELS,
} from '../lib/pedagogicalLogic';

interface KanbanViewProps {
  dataset: HubDataset;
  selectedClass?: ClassCode|'ALL';
  onClassChange?: (code:ClassCode|'ALL')=>void;
  activeRole: StaffRole;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  onSelectStudent: (student: Student) => void;
}

const STATUS_ORDER: MilestoneStatus[] = [
  'nao_iniciado',
  'tema_definido',
  'em_andamento',
  'atencao',
  'concluido',
];

const COLUMNS: {
  status: MilestoneStatus;
  title: string;
  accentText: string;
  topBar: string;
  stepIndex: number;
}[] = [
  { status: 'nao_iniciado', title: 'Sem Tema', accentText: 'text-amber-800', topBar: 'bg-amber-500', stepIndex: 1 },
  { status: 'tema_definido', title: 'Tema Definido', accentText: 'text-slate-800', topBar: 'bg-slate-400', stepIndex: 2 },
  { status: 'em_andamento', title: 'Em Andamento', accentText: 'text-blue-800', topBar: 'bg-blue-600', stepIndex: 3 },
  { status: 'atencao', title: 'Risco de Atraso', accentText: 'text-red-800', topBar: 'bg-red-600', stepIndex: 4 },
  { status: 'concluido', title: 'Concluído', accentText: 'text-emerald-800', topBar: 'bg-emerald-600', stepIndex: 5 },
];

export const KanbanView: React.FC<KanbanViewProps> = ({
  dataset,
  selectedClass,
  onClassChange,
  activeRole,
  onUpdateMilestoneStatus,
  onSelectStudent,
}) => {
  const [typeFilter, setTypeFilter] = useState<MilestoneType | 'ALL'>('ALL');
  const [localClass, setLocalClass] = useState<ClassCode | 'ALL'>('ALL');
  const classFilter=selectedClass??localClass;
  const setClassFilter=onClassChange??setLocalClass;
  const [queryText, setQueryText] = useState('');

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of dataset.students) map.set(s.id, s);
    return map;
  }, [dataset.students]);

  const filteredMilestones = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return dataset.milestones.filter((m) => {
      if (typeFilter !== 'ALL' && m.type !== typeFilter) return false;
      if (classFilter !== 'ALL' && m.classCode !== classFilter) return false;
      if (!q) return true;
      const student = studentMap.get(m.studentId);
      return (
        m.titleOrTopic.toLowerCase().includes(q) ||
        m.subjectArea.toLowerCase().includes(q) ||
        m.supervisorName.toLowerCase().includes(q) ||
        (student?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [dataset.milestones, typeFilter, classFilter, queryText, studentMap]);

  const summary = useMemo(() => {
    const total = filteredMilestones.length || 1;
    const onTrack = filteredMilestones.filter(
      (m) => m.stageStatus === 'tema_definido' || m.stageStatus === 'em_andamento' || m.stageStatus === 'concluido'
    ).length;
    const needsAction = filteredMilestones.filter(
      (m) => m.stageStatus === 'nao_iniciado' || m.stageStatus === 'atencao'
    ).length;
    return {
      total: filteredMilestones.length,
      onTrackPct: Math.round((onTrack / total) * 100),
      needsAction,
    };
  }, [filteredMilestones]);

  const editable = canEditMilestones(activeRole);

  return (
    <div className="space-y-5">
      {/* Contextual Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Central de Projetos</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Acompanhe Personal Project, CAS e Extended Essay e avance etapas com um clique.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs">
          <div>
            <span className="text-slate-500">No ritmo: </span>
            <strong className="font-mono tabular-nums text-emerald-700">{summary.onTrackPct}%</strong>
          </div>
          <div>
            <span className="text-slate-500">Pedem ação: </span>
            <strong className="font-mono tabular-nums text-amber-700">{summary.needsAction}</strong>
          </div>
          <div>
            <span className="text-slate-500">Total filtrado: </span>
            <strong className="font-mono tabular-nums text-slate-900">{summary.total}</strong>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filtrar por tipo de projeto"
            className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'personal_project', label: 'Personal Project (MYP)' },
                { id: 'extended_essay', label: 'Extended Essay (DP)' },
                { id: 'cas', label: 'CAS (DP)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-75 whitespace-nowrap shrink-0 ${
                  typeFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="kanban-class-filter" className="sr-only">
              Filtrar Kanban por turma
            </label>
            <select
              id="kanban-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as ClassCode | 'ALL')}
              className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="ALL">Todas as turmas</option>
              <option value="1MIN1">1MIN1 (MYP)</option>
              <option value="2MIN1">2MIN1 (DP)</option>
              <option value="2MIN2">2MIN2 (DP)</option>
              <option value="3MIN1">3MIN1 (DP)</option>
              <option value="SEM_TURMA">Sem turma</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="kanban-search" className="sr-only">
                Buscar projeto por estudante, tema ou supervisor
              </label>
              <input
                id="kanban-search"
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Buscar estudante ou tema..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5-Column Kanban Board */}
      <section aria-label="Quadro Kanban de Projetos" className="overflow-x-auto pb-2">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 min-w-[300px] xl:min-w-0">
          {COLUMNS.map((col) => {
            const colItems = filteredMilestones.filter((m) => m.stageStatus === col.status);
            const colIdx = STATUS_ORDER.indexOf(col.status);
            const prevStatus = colIdx > 0 ? STATUS_ORDER[colIdx - 1] : null;
            const nextStatus = colIdx < STATUS_ORDER.length - 1 ? STATUS_ORDER[colIdx + 1] : null;

            return (
              <div
                key={col.status}
                data-testid={`kanban-col-${col.status}`}
                className="bg-slate-100/80 border border-slate-200 rounded-xl flex flex-col max-h-[680px] overflow-hidden"
              >
                <div className={`h-1 w-full ${col.topBar}`} aria-hidden="true" />
                <div className="px-3.5 py-3 border-b border-slate-200 flex items-center justify-between bg-white">
                  <h2 className={`text-xs font-semibold ${col.accentText}`}>{col.title}</h2>
                  <span
                    className="text-xs font-mono font-semibold text-slate-700 tabular-nums"
                    data-testid={`kanban-count-${col.status}`}
                  >
                    {colItems.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colItems.slice(0, 18).map((item) => {
                    const student = studentMap.get(item.studentId);
                    if (!student) return null;

                    return (
                      <article
                        key={item.id}
                        className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="text-left text-xs font-semibold text-slate-900 hover:text-blue-700 transition-colors leading-snug"
                          >
                            {student.fullName}
                          </button>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                            {item.classCode}
                          </span>
                        </div>

                        <p className="text-[11px] font-medium text-blue-800">
                          {MILESTONE_TYPE_LABELS[item.type]} · {item.subjectArea}
                        </p>

                        <p className="text-xs text-slate-600 leading-snug line-clamp-2">
                          {item.titleOrTopic}
                        </p>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="truncate">{item.supervisorName}</span>
                          <span className="font-mono tabular-nums shrink-0">{item.nextDeadline}</span>
                        </div>

                        {editable && !item.id.startsWith('workspace:') && (
                          <div className="pt-1 flex items-center gap-1.5">
                            {prevStatus && (
                              <button
                                type="button"
                                onClick={() => onUpdateMilestoneStatus(item.id, prevStatus)}
                                aria-label={`Voltar projeto de ${student.fullName} para ${MILESTONE_STATUS_LABELS[prevStatus]}`}
                                title={`Voltar para ${MILESTONE_STATUS_LABELS[prevStatus]}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors shrink-0"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <label htmlFor={`kanban-move-${item.id}`} className="sr-only">
                              Alterar status de {student.fullName} ({MILESTONE_TYPE_LABELS[item.type]})
                            </label>
                            <select
                              id={`kanban-move-${item.id}`}
                              value={item.stageStatus}
                              onChange={(e) =>
                                onUpdateMilestoneStatus(item.id, e.target.value as MilestoneStatus)
                              }
                              className="flex-1 min-w-0 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                              {(Object.keys(MILESTONE_STATUS_LABELS) as MilestoneStatus[]).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {MILESTONE_STATUS_LABELS[st]}
                                  </option>
                                )
                              )}
                            </select>

                            {nextStatus && (
                              <button
                                type="button"
                                onClick={() => onUpdateMilestoneStatus(item.id, nextStatus)}
                                aria-label={`Avançar projeto de ${student.fullName} para ${MILESTONE_STATUS_LABELS[nextStatus]}`}
                                title={`Avançar para ${MILESTONE_STATUS_LABELS[nextStatus]}`}
                                className="p-1.5 text-blue-700 hover:bg-blue-50 border border-blue-200 rounded-md transition-colors shrink-0"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {colItems.length > 18 && (
                    <p className="text-center text-xs text-slate-500 py-2">
                      + {colItems.length - 18} projeto(s) nesta etapa
                    </p>
                  )}

                  {colItems.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-8">
                      Nenhum projeto nesta coluna
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
