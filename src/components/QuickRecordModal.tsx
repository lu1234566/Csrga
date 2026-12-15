import { getTodayIso, schoolDateOffset } from '../lib/schoolDate';
import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  StaffRole,
  Student,
  TimelineCategory,
  TimelineRecord,
  VisibilityLevel,
} from '../types/pedagogical';
import {
  getAllowedTimelineCategoriesForRole,
  getDefaultVisibilityForCategory,
  TIMELINE_CATEGORY_LABELS,
  validateTimelineInput,
  VISIBILITY_LABELS,
} from '../lib/pedagogicalLogic';

interface QuickRecordModalProps {
  open: boolean;
  students: Student[];
  activeRole: StaffRole;
  currentUserName: string;
  currentUserUid: string;
  onClose: () => void;
  onCreateTimelineRecord: (record: Omit<TimelineRecord, 'id'>) => void;
}

const QUICK_TEMPLATES: {
  label: string;
  category: TimelineCategory;
  summary: string;
  actionItems: string;
}[] = [
  {
    label: 'Alinhamento de projeto',
    category: 'mentor_chat',
    summary: 'Conversa de acompanhamento sobre o andamento do projeto da série e cronograma das próximas entregas.',
    actionItems: 'Validar próxima entrega parcial com o supervisor na semana seguinte.',
  },
  {
    label: 'Reunião com família',
    category: 'family_meeting',
    summary: 'Reunião com responsáveis para alinhar rotina de estudos, engajamento acadêmico e apoios disponíveis.',
    actionItems: 'Enviar retorno à família em 15 dias sobre a evolução acordada.',
  },
  {
    label: 'Conselho de classe',
    category: 'class_council',
    summary: 'Sinalização pedagógica de conselho referente ao desempenho em avaliações e participação em aula.',
    actionItems: 'Acompanhar frequência no apoio acadêmico da disciplina.',
  },
];

export const QuickRecordModal: React.FC<QuickRecordModalProps> = ({
  open,
  students,
  activeRole,
  currentUserName,
  currentUserUid,
  onClose,
  onCreateTimelineRecord,
}) => {
  const allowedCategories = useMemo(
    () => getAllowedTimelineCategoriesForRole(activeRole),
    [activeRole]
  );

  const [studentSearch, setStudentSearch] = useState('');
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [category, setCategory] = useState<TimelineCategory>(allowedCategories[0] || 'mentor_chat');
  const [visibility, setVisibility] = useState<VisibilityLevel>('mentoria');
  const [summary, setSummary] = useState('');
  const [actionItems, setActionItems] = useState('');
  const [followUpDate, setFollowUpDate] = useState(() => schoolDateOffset(7));
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const defaultCat = allowedCategories[0] || 'observation';
    setCategory(defaultCat);
    setVisibility(getDefaultVisibilityForCategory(defaultCat, activeRole));
    setErrors({});
    setStudentSearch('');
  }, [activeRole, allowedCategories, open]);

  const matchingStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.raCode.toLowerCase().includes(q) ||
        s.classCode.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  useEffect(() => {
    if (matchingStudents.length > 0 && !matchingStudents.some((s) => s.id === studentId)) {
      setStudentId(matchingStudents[0].id);
    }
  }, [matchingStudents, studentId]);

  if (!open) return null;

  const selectedStudent = students.find((s) => s.id === studentId) || matchingStudents[0];

  const applyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    if (allowedCategories.includes(tpl.category)) {
      setCategory(tpl.category);
      setVisibility(getDefaultVisibilityForCategory(tpl.category, activeRole));
    }
    setSummary(tpl.summary);
    setActionItems(tpl.actionItems);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateTimelineInput({
      category,
      summary,
      actionItems,
      followUpDate,
      role: activeRole,
    });

    if (!result.valid) {
      setErrors(result.errors as Record<string, string>);
      return;
    }

    if (!selectedStudent) return;

    onCreateTimelineRecord({
      studentId: selectedStudent.id,
      classCode: selectedStudent.classCode,
      authorUid: currentUserUid,
      authorName: currentUserName,
      category,
      occurredAt: getTodayIso(),
      summary: summary.trim(),
      actionItems: actionItems.trim() || 'Sem encaminhamento adicional.',
      followUpDate,
      followUpStatus: 'aberto',
      visibilityLevel: activeRole === 'professor' ? 'geral' : visibility,
    });

    setSummary('');
    setActionItems('');
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Novo registro rápido na linha do tempo"
    >
      <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Novo Registro na Linha do Tempo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Busque o estudante e salve o atendimento sem precisar abrir Google Docs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de novo registro"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Searchable Student Picker */}
          <div className="space-y-2">
            <label htmlFor="quick-student-search" className="block text-xs font-medium text-slate-700">
              Estudante
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="quick-student-search"
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Filtrar por nome, RA ou turma..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <select
                id="quick-student"
                aria-label="Selecionar estudante"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {matchingStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.classCode} · {s.raCode})
                  </option>
                ))}
                {matchingStudents.length === 0 && (
                  <option value="">Nenhum estudante encontrado</option>
                )}
              </select>
            </div>
          </div>

          {/* 1-Click Templates */}
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">Modelos rápidos (1 clique):</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.filter((t) => allowedCategories.includes(t.category)).map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quick-category" className="block text-xs font-medium text-slate-700 mb-1">
                Categoria
              </label>
              <select
                id="quick-category"
                value={category}
                onChange={(e) => {
                  const cat = e.target.value as TimelineCategory;
                  setCategory(cat);
                  setVisibility(getDefaultVisibilityForCategory(cat, activeRole));
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {allowedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {TIMELINE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-visibility" className="block text-xs font-medium text-slate-700 mb-1">
                Visibilidade (LGPD)
              </label>
              <select
                id="quick-visibility"
                value={visibility}
                disabled={activeRole === 'professor'}
                onChange={(e) => setVisibility(e.target.value as VisibilityLevel)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
              >
                <option value="geral">{VISIBILITY_LABELS.geral}</option>
                {activeRole !== 'professor' && (
                  <option value="mentoria">{VISIBILITY_LABELS.mentoria}</option>
                )}
                {activeRole === 'coordenacao' && (
                  <option value="restrito_coordenacao">
                    {VISIBILITY_LABELS.restrito_coordenacao}
                  </option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="quick-summary" className="block text-xs font-medium text-slate-700 mb-1">
              Resumo do atendimento *
            </label>
            <textarea
              id="quick-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Descreva os principais pontos discutidos..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {errors.summary && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {errors.summary}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="quick-actions" className="block text-xs font-medium text-slate-700 mb-1">
                Encaminhamentos
              </label>
              <input
                id="quick-actions"
                type="text"
                value={actionItems}
                onChange={(e) => setActionItems(e.target.value)}
                placeholder="Próximos passos combinados"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="quick-date" className="block text-xs font-medium text-slate-700 mb-1">
                Prazo
              </label>
              <input
                id="quick-date"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!selectedStudent}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
            >
              Registrar atendimento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
