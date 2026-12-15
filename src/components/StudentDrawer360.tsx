import { canReadSnapshot, documentSnapshot, snapshotStatus } from '../lib/documentSnapshots';
import { getTodayIso, schoolDateOffset } from '../lib/schoolDate';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import type {
  AcademicMilestone,
  HubDataset,
  PeiRecord,
  MilestoneStatus,
  StaffRole,
  Student,
  SupportStatus,
  TimelineCategory,
  TimelineRecord,
  VisibilityLevel,
} from '../types/pedagogical';
import {
  canEditMilestones,
  canEditSupportPlans,
  canViewAlert,
  canViewPeiFlag,
  canViewPeiSummary,
  canViewTimelineRecord,
  getAllowedTimelineCategoriesForRole,
  getDefaultVisibilityForCategory,
  isFollowUpOverdue,
  MILESTONE_STATUS_LABELS,
  MILESTONE_TYPE_LABELS,
  SUPPORT_STATUS_LABELS,
  TIMELINE_CATEGORY_LABELS,
  validateTimelineInput,
  VISIBILITY_LABELS,
} from '../lib/pedagogicalLogic';

interface StudentDrawer360Props {
  student: Student | null;
  openNewRecordInitially?: boolean;
  dataset: HubDataset;
  activeRole: StaffRole;
  currentUserName: string;
  currentUserUid: string;
  onClose: () => void;
  onCreateTimelineRecord: (record: Omit<TimelineRecord, 'id'>) => void;
  onResolveFollowUp: (recordId: string) => void;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  onUpdateSupportStatus: (planId: string, status: SupportStatus) => void;
  onRequestPei?: (studentId:string)=>Promise<PeiRecord|null>;
  onAuditSensitiveView: (student: Student, targetType: string, details: string) => void;
  onOpenFamilyReport: (studentId: string) => void;
}

type DrawerTab = 'timeline' | 'academic' | 'supports' | 'legacy' | 'source';

const DRAWER_TEMPLATES: {
  label: string;
  category: TimelineCategory;
  summary: string;
  actionItems: string;
}[] = [
  {
    label: 'Alinhamento de projeto',
    category: 'mentor_chat',
    summary: 'Conversa individual para destravar etapas do projeto e revisar o cronograma da semana.',
    actionItems: 'Trazer próxima entrega parcial revisada na próxima mentoria.',
  },
  {
    label: 'Contato com família',
    category: 'family_meeting',
    summary: 'Alinhamento com responsáveis sobre rotina de estudos, bem-estar e frequência aos apoios.',
    actionItems: 'Retornar à família em 15 dias com atualização de desempenho.',
  },
  {
    label: 'Sinalização de conselho',
    category: 'class_council',
    summary: 'Observação de conselho de classe destacando pontos fortes e necessidade de reforço pontual.',
    actionItems: 'Acompanhar adesão aos plantões da disciplina.',
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const StudentDrawer360: React.FC<StudentDrawer360Props> = ({
  student,
  openNewRecordInitially = false,
  dataset,
  activeRole,
  currentUserName,
  currentUserUid,
  onClose,
  onCreateTimelineRecord,
  onResolveFollowUp,
  onUpdateMilestoneStatus,
  onUpdateSupportStatus,
  onRequestPei,
  onAuditSensitiveView,
  onOpenFamilyReport,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('timeline');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<TimelineCategory | 'ALL'>('ALL');
  const [showNewForm, setShowNewForm] = useState(false);
  const [peiRevealed, setPeiRevealed] = useState(false);
  const [institutionalPei,setInstitutionalPei] = useState<PeiRecord|null>(null);
  const [peiError,setPeiError] = useState('');
  const [peiBusy,setPeiBusy] = useState(false);

  const allowedCategories = useMemo(
    () => getAllowedTimelineCategoriesForRole(activeRole),
    [activeRole]
  );

  const [newCategory, setNewCategory] = useState<TimelineCategory>(
    allowedCategories[0] || 'mentor_chat'
  );
  const [newSummary, setNewSummary] = useState('');
  const [newActionItems, setNewActionItems] = useState('');
  const [newFollowUpDate, setNewFollowUpDate] = useState(() => schoolDateOffset(7));
  const [newVisibility, setNewVisibility] = useState<VisibilityLevel>('mentoria');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!student) return;
    setActiveTab(dataset.sourceMode === 'local' && !openNewRecordInitially ? 'source' : 'timeline');
    setShowNewForm(openNewRecordInitially && allowedCategories.length > 0);
    setPeiRevealed(false);
    setFormErrors({});
  }, [student?.id, openNewRecordInitially, allowedCategories.length]);

  useEffect(() => {
    const defaultCat = allowedCategories[0] || 'observation';
    setNewCategory(defaultCat);
    setNewVisibility(getDefaultVisibilityForCategory(defaultCat, activeRole));
  }, [activeRole, allowedCategories]);

  if (!student) return null;

  const studentMilestones = dataset.milestones.filter((m) => m.studentId === student.id);
  const studentSupports = dataset.supportPlans.filter((p) => p.studentId === student.id);
  const studentPei = institutionalPei ?? dataset.peiRecords[student.id];
  const studentLegacyLinks = dataset.legacyLinks.filter((l) => l.studentId === student.id);
  const visibleAlerts = dataset.alerts.filter(
    (a) => a.studentId === student.id && canViewAlert(a, activeRole)
  );

  const visibleTimeline = dataset.timelineRecords
    .filter((r) => r.studentId === student.id && canViewTimelineRecord(r, activeRole, currentUserUid))
    .filter((r) => categoryFilter === 'ALL' || r.category === categoryFilter)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const hiddenTimelineCount = dataset.timelineRecords.filter(
    (r) => r.studentId === student.id && !canViewTimelineRecord(r, activeRole, currentUserUid)
  ).length;

  const primaryMilestone = studentMilestones[0];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(student.institutionalEmail);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleCategoryChange = (cat: TimelineCategory) => {
    setNewCategory(cat);
    setNewVisibility(getDefaultVisibilityForCategory(cat, activeRole));
  };

  const applyTemplate = (tpl: (typeof DRAWER_TEMPLATES)[number]) => {
    if (allowedCategories.includes(tpl.category)) {
      setNewCategory(tpl.category);
      setNewVisibility(getDefaultVisibilityForCategory(tpl.category, activeRole));
    }
    setNewSummary(tpl.summary);
    setNewActionItems(tpl.actionItems);
    setFormErrors({});
  };

  const handleSubmitNewRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTimelineInput({
      category: newCategory,
      summary: newSummary,
      actionItems: newActionItems,
      followUpDate: newFollowUpDate,
      role: activeRole,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors as Record<string, string>);
      return;
    }

    onCreateTimelineRecord({
      studentId: student.id,
      classCode: student.classCode,
      authorUid: currentUserUid,
      authorName: currentUserName,
      category: newCategory,
      occurredAt: getTodayIso(),
      summary: newSummary.trim(),
      actionItems: newActionItems.trim() || 'Sem encaminhamento adicional.',
      followUpDate: newFollowUpDate,
      followUpStatus: 'aberto',
      visibilityLevel: activeRole === 'professor' ? 'geral' : newVisibility,
    });

    setNewSummary('');
    setNewActionItems('');
    setFormErrors({});
    setShowNewForm(false);
  };

  const handleRevealPei = async () => {
    if (onRequestPei) {
      if(peiBusy)return;
      setPeiBusy(true);setPeiError('');
      try {
        const record=await onRequestPei(student.id);
        setInstitutionalPei(record);
        if(record)setPeiRevealed(true);
        else setPeiError('Nenhum PEI disponível.');
      } catch { setPeiError('O servidor não confirmou a consulta.'); }
      finally {setPeiBusy(false);}
      return;
    }
    setPeiRevealed(true);
    onAuditSensitiveView(
      student,
      'pei_record',
      `Visualização de resumo clínico de PEI de ${student.fullName} (${student.raCode}).`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha 360 de ${student.fullName}`}
    >
      <div
        className="fixed inset-0 bg-slate-900/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-3xl bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Fixed Student Header */}
        <header className="px-4 sm:px-6 pt-5 pb-4 border-b border-slate-200 bg-white shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-3" >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-display font-bold text-sm flex items-center justify-center shrink-0"
              >
                {getInitials(student.fullName)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
                  <span>{student.raCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{student.classCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>Programa {student.programStage}</span>
                </div>
                <h2 className="mt-0.5 text-xl font-semibold text-slate-900 break-words">
                  {student.fullName}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {allowedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('timeline');
                    setShowNewForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Registrar
                </button>
              )}
              {!onRequestPei&&<button
                type="button"
                onClick={() => onOpenFamilyReport(student.id)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                Relatório PDF
              </button>}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar ficha 360 do estudante"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label={`Copiar e-mail de ${student.fullName}`}
              className="inline-flex items-center gap-1.5 font-mono text-slate-700 hover:text-blue-700 transition-colors max-w-full break-all"
            >
              <span>{student.institutionalEmail}</span>
              {copiedEmail ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-medium">
                  <Check className="w-3.5 h-3.5" />
                  Copiado
                </span>
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
            <span aria-hidden="true" className="text-slate-300">
              |
            </span>
            <span>{student.areasOfInterest.join(' · ')}</span>
          </div>

          {/* Compact At-a-Glance Strip */}
          <div className="mt-3.5 grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500">Projeto da série</p>
              <p className="font-semibold text-slate-900 truncate mt-0.5">
                {primaryMilestone ? MILESTONE_STATUS_LABELS[primaryMilestone.stageStatus] : '—'}
              </p>
            </div>
            <div className="min-w-0 border-l border-slate-200 pl-3">
              <p className="text-[11px] text-slate-500">Apoios &amp; PEI</p>
              <p className="font-semibold text-slate-900 truncate mt-0.5">
                {studentSupports.length > 0
                  ? `${studentSupports.length} apoio(s)`
                  : dataset.sourceMode === 'local' ? 'Sem registro estruturado' : 'Sem apoio'}
                {canViewPeiFlag(activeRole) && student.hasPei ? dataset.sourceMode === 'local' ? ' · PEI na origem' : ' · PEI Ativo' : ''}
              </p>
            </div>
            <div className="min-w-0 border-l border-slate-200 pl-3">
              <p className="text-[11px] text-slate-500">Histórico</p>
              <p className="font-semibold font-mono tabular-nums text-slate-900 truncate mt-0.5">
                {visibleTimeline.length} reg. · {studentLegacyLinks.length} Docs
              </p>
            </div>
          </div>

          {/* Discreet Care / Alert Signals */}
          {(visibleAlerts.length > 0 || student.councilAlert) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {student.councilAlert && (
                <span className="font-medium text-red-700">Sinalização de Conselho (1º Trim.)</span>
              )}
              {visibleAlerts.map((alert) => (
                <span
                  key={alert.id}
                  className={`font-medium ${
                    alert.severity === 'critico' ? 'text-red-700' : 'text-amber-700'
                  }`}
                >
                  {alert.alertType === 'alergia_alimentar'
                    ? 'Alergia alimentar'
                    : alert.alertType === 'restricao_religiosa'
                      ? 'Restrição alimentar'
                      : alert.alertType === 'alerta_emocional'
                        ? 'Alerta emocional'
                        : 'Acompanhamento especial'}
                </span>
              ))}
            </div>
          )}

          {/* Drawer Tabs */}
          <div
            role="tablist"
            aria-label="Seções da Ficha 360"
            className="mt-3.5 flex items-center gap-6 border-t border-slate-100 pt-3 overflow-x-auto"
          >
            {(
              [
                { id: 'timeline', label: `Linha do Tempo (${visibleTimeline.length})` },
                { id: 'academic', label: `Acadêmico (${student.programStage})` },
                { id: 'supports', label: `Apoios & Atividades (${studentSupports.length})` },
                { id: 'legacy', label: `Documentos (${studentLegacyLinks.length})` },
                ...(dataset.sourceMode === 'local' ? [{ id: 'source' as const, label: 'Origem (planilha)' }] : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2 text-xs font-semibold border-b-2 transition-colors duration-75 whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 bg-slate-50/50 space-y-5">
          {activeTab === 'source' && dataset.sourceMode === 'local' && <section className="bg-white border rounded-xl p-4 space-y-3">
            <h3 className="font-semibold text-sm">Registros originais da planilha</h3>
            <p className="text-xs text-slate-500">Valores preservados sem inferir datas, presença, status ou diagnóstico. Campo não preenchido significa não informado. Links disponíveis na aba Docs Legados após associação preliminar.</p>
            {(dataset.sourceRows??[]).filter(r=>r.studentId===student.id).map(r=><div key={r.sheet+'-'+r.row} className="space-y-3"><p className="text-xs text-slate-500">{r.sheet} · linha {r.row}</p>{r.fields.map(f=><div key={f.cell} className="border-b pb-2"><p className="text-xs font-semibold text-slate-600">{f.label} ({f.cell})</p><p className="text-sm whitespace-pre-wrap break-words">{f.value||'Não informado'}</p>{f.comment&&<p className="text-xs text-slate-600 whitespace-pre-wrap">Comentário: {f.comment.text}</p>}{f.link&&<p className="text-xs text-slate-500">Hiperlink preservado na origem</p>}</div>)}</div>)}
          </section>}
          {/* TAB 1: TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <label htmlFor="timeline-category-filter" className="sr-only">
                    Filtrar linha do tempo por categoria
                  </label>
                  <select
                    id="timeline-category-filter"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as TimelineCategory | 'ALL')}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="ALL">Todas as categorias</option>
                    {(Object.keys(TIMELINE_CATEGORY_LABELS) as TimelineCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {TIMELINE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>

                  {hiddenTimelineCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Lock className="w-3.5 h-3.5" />
                      {hiddenTimelineCount} restrito(s) oculto(s)
                    </span>
                  )}
                </div>

                {allowedCategories.length > 0 && !showNewForm && (
                  <button
                    type="button"
                    onClick={() => setShowNewForm(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo Registro
                  </button>
                )}
              </div>

              {showNewForm && (
                <form
                  onSubmit={handleSubmitNewRecord}
                  noValidate
                  className="bg-white border border-blue-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Novo registro na linha do tempo
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewForm(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Cancelar
                    </button>
                  </div>

                  {/* 1-Click Quick Templates */}
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Preencher modelo rápido:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DRAWER_TEMPLATES.filter((t) => allowedCategories.includes(t.category)).map(
                        (tpl) => (
                          <button
                            key={tpl.label}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                          >
                            {tpl.label}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="drawer-rec-cat" className="block text-xs font-medium text-slate-700 mb-1">
                        Categoria
                      </label>
                      <select
                        id="drawer-rec-cat"
                        value={newCategory}
                        onChange={(e) => handleCategoryChange(e.target.value as TimelineCategory)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        {allowedCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {TIMELINE_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                      {formErrors.category && (
                        <p className="mt-1 text-xs text-red-700">{formErrors.category}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="drawer-rec-vis" className="block text-xs font-medium text-slate-700 mb-1">
                        Nível de sigilo (LGPD)
                      </label>
                      <select
                        id="drawer-rec-vis"
                        value={newVisibility}
                        disabled={activeRole === 'professor'}
                        onChange={(e) => setNewVisibility(e.target.value as VisibilityLevel)}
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
                    <label htmlFor="drawer-rec-summary" className="block text-xs font-medium text-slate-700 mb-1">
                      Resumo do atendimento *
                    </label>
                    <textarea
                      id="drawer-rec-summary"
                      rows={3}
                      value={newSummary}
                      onChange={(e) => setNewSummary(e.target.value)}
                      placeholder="Registre os pontos centrais da conversa, reunião ou conselho..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    {formErrors.summary && (
                      <p className="mt-1 text-xs text-red-700" role="alert">
                        {formErrors.summary}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="drawer-rec-actions" className="block text-xs font-medium text-slate-700 mb-1">
                        Encaminhamentos combinados
                      </label>
                      <input
                        id="drawer-rec-actions"
                        type="text"
                        value={newActionItems}
                        onChange={(e) => setNewActionItems(e.target.value)}
                        placeholder="Ex.: Revisar tema do projeto com orientador até sexta"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="drawer-rec-date" className="block text-xs font-medium text-slate-700 mb-1">
                        Prazo de retorno
                      </label>
                      <input
                        id="drawer-rec-date"
                        type="date"
                        value={newFollowUpDate}
                        onChange={(e) => setNewFollowUpDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowNewForm(false)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                    >
                      Salvar registro
                    </button>
                  </div>
                </form>
              )}

              {/* Timeline Feed */}
              <div className="space-y-3" data-testid="student-timeline-list">
                {visibleTimeline.map((rec) => {
                  const overdue = isFollowUpOverdue(rec, getTodayIso());
                  return (
                    <article
                      key={rec.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-600">
                          <span className="font-semibold text-slate-900">
                            {TIMELINE_CATEGORY_LABELS[rec.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{rec.occurredAt}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rec.authorName}</span>
                        </div>
                        <span
                          className={`font-medium ${
                            rec.visibilityLevel === 'restrito_coordenacao'
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {VISIBILITY_LABELS[rec.visibilityLevel]}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800 leading-relaxed">{rec.summary}</p>

                      <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="text-slate-600">
                          <strong className="font-medium text-slate-800">Encaminhamento:</strong>{' '}
                          {rec.actionItems}
                          {rec.followUpDate && (
                            <span
                              className={`ml-2 font-mono tabular-nums ${
                                overdue ? 'text-red-700 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              (Prazo: {rec.followUpDate}
                              {overdue ? ' · Vencido' : ''})
                            </span>
                          )}
                        </div>

                        {rec.followUpStatus === 'resolvido' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Resolvido
                          </span>
                        ) : (
                          activeRole !== 'professor' && (!rec.councilDecision || activeRole==='coordenacao') && (
                            <button
                              type="button"
                              onClick={() => onResolveFollowUp(rec.id)}
                              className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                            >
                              Marcar resolvido
                            </button>
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
                {visibleTimeline.length === 0 && (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Nenhum registro visível nesta categoria para o estudante.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ACADEMIC JOURNEY */}
          {activeTab === 'academic' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Projetos Obrigatórios —{' '}
                  {student.programStage === 'MYP'
                    ? '1ª Série (MYP · Personal Project)'
                    : `${student.classCode} (DP · CAS & Extended Essay)`}
                </h3>
                <div className="mt-4 divide-y divide-slate-100">
                  {studentMilestones.map((ms: AcademicMilestone) => (
                    <div key={ms.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium text-blue-800">
                            {MILESTONE_TYPE_LABELS[ms.type]} · {ms.subjectArea}
                          </p>
                          <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                            {ms.titleOrTopic}
                          </h4>
                        </div>

                        {canEditMilestones(activeRole) && !ms.id.startsWith('workspace:') ? (
                          <div className="shrink-0">
                            <label htmlFor={`ms-status-${ms.id}`} className="sr-only">
                              Status de {MILESTONE_TYPE_LABELS[ms.type]}
                            </label>
                            <select
                              id={`ms-status-${ms.id}`}
                              value={ms.stageStatus}
                              onChange={(e) =>
                                onUpdateMilestoneStatus(ms.id, e.target.value as MilestoneStatus)
                              }
                              className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                              {(Object.keys(MILESTONE_STATUS_LABELS) as MilestoneStatus[]).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {MILESTONE_STATUS_LABELS[st]}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-slate-700">
                            {MILESTONE_STATUS_LABELS[ms.stageStatus]}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                        <span>Supervisor: {ms.supervisorName}</span>
                        <span className="font-mono tabular-nums">
                          Próxima entrega: {ms.nextDeadline}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{ms.notes}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Conselho de Classe &amp; Olimpíadas Científicas
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{student.councilSummary}</p>
                <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <strong className="font-medium text-slate-800">Olimpíadas inscritas:</strong>{' '}
                  {student.olympiads.length > 0
                    ? student.olympiads.join(' · ')
                    : 'Nenhuma olimpíada registrada neste trimestre.'}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SUPPORTS, PEI & EXTRACURRICULARS */}
          {activeTab === 'supports' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Apoios Acadêmicos (Convocação vs. Frequência Real)
                </h3>
                {studentSupports.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Nenhum apoio acadêmico ativo para este estudante.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {studentSupports.map((plan) => (
                      <div
                        key={plan.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{plan.subject}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {plan.attendanceRecorded === false ? 'Frequência: sem sessões válidas' : plan.attendanceRecorded ? `Frequência: ${plan.attendanceRate}% pelas sessões da Gestão V2` : `Frequência de exemplo: ${plan.attendanceRate}%`}
                          </p>
                        </div>

                        {canEditSupportPlans(activeRole) ? (
                          <select
                            aria-label={`Status do apoio em ${plan.subject}`}
                            value={plan.status}
                            onChange={(e) =>
                              onUpdateSupportStatus(plan.id, e.target.value as SupportStatus)
                            }
                            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            {(Object.keys(SUPPORT_STATUS_LABELS) as SupportStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {SUPPORT_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-slate-700">
                            {SUPPORT_STATUS_LABELS[plan.status]}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  PEI e Alertas de Cuidado (Proteção LGPD)
                </h3>
                {peiError&&<p role="status" className="text-xs">{peiError}</p>}

                {student.hasPei || (onRequestPei && canViewPeiSummary(activeRole)) ? (
                  canViewPeiSummary(activeRole) && (studentPei || onRequestPei) ? (
                    <div className="space-y-2">
                      {!peiRevealed ? (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-slate-700">
                            <p className="font-semibold text-slate-900">
                              Resumo clínico de PEI protegido por auditoria
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              O acesso será registrado automaticamente na trilha de auditoria LGPD.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={()=>void handleRevealPei()}
                            disabled={peiBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {peiBusy ? 'Consultando...' : 'Revelar PEI'}
                          </button>
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-700">
                          <p className="font-semibold text-slate-900">
                            Resumo do PEI (revisado em {studentPei?.lastReviewDate})
                          </p>
                          <p className="leading-relaxed">{studentPei?.peiSummary}</p>
                          <p className="leading-relaxed">
                            <strong className="text-slate-900">Acomodações:</strong>{' '}
                            {studentPei?.accommodations}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-xs text-slate-600">
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        Estudante possui PEI ativo. O detalhamento clínico é restrito ao perfil
                        Coordenação / Orientação.
                      </span>
                    </div>
                  )
                ) : (
                  <p className="text-xs text-slate-500">Sem PEI cadastrado para este estudante.</p>
                )}

                {visibleAlerts.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    {visibleAlerts.map((alert) => (
                      <div key={alert.id} className="text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">
                          {alert.alertType === 'alergia_alimentar'
                            ? 'Alergia alimentar'
                            : alert.alertType === 'restricao_religiosa'
                              ? 'Restrição religiosa'
                              : alert.alertType === 'alerta_emocional'
                                ? 'Alerta emocional'
                                : 'Acompanhamento especial'}
                          :
                        </span>{' '}
                        {alert.description}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Clubes e Atividades Paralelas</h3>
                <p className="text-sm text-slate-700">
                  {student.clubs.join(' · ') || 'Nenhum clube informado.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: LEGACY GOOGLE DOCS LINKS */}
          {activeTab === 'legacy' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Histórico Legado (Google Docs migrados de 2025/2026)
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {dataset.sourceMode === 'local' ? 'Documentos da planilha e situação da leitura na conta autorizada. Texto integral não revisado disponível somente no cofre local da coordenação. Divergências ficam retidas.' : 'Atalhos fictícios que simulam os documentos legados.'}
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {studentLegacyLinks.map((link) => {
                  const snapshot=documentSnapshot(dataset,link);
                  const canRead=canReadSnapshot(activeRole,dataset,window.location.hostname);
                  return (
                  <div
                    key={link.id}
                    className="py-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0">
                      <p className="font-medium text-slate-900 break-words">{link.title}</p>
                      <p className="text-slate-500 font-mono tabular-nums mt-0.5">
                        {link.category} · {dataset.sourceMode === 'local' ? snapshotStatus(snapshot) : `Migrado em ${link.migratedAt}`}
                      </p>
                    </div>
                    {snapshot?.status!=='held'&&<a
                      href={link.googleDocUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap shrink-0"
                    >
                      Abrir Doc
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>}</div>
                    {canRead&&snapshot?.status==='read'&&<details className="rounded-lg border bg-slate-50 p-3">
                      <summary className="cursor-pointer font-semibold">Ler documento — {snapshot.hasContent?'texto de origem':'modelo'}</summary>
                      <p className="mt-2 font-semibold break-words">{snapshot.title}</p>
                      <p className="mt-1 text-slate-600">{snapshot.identity==='row_only'?'Identidade precisa de conferência. ':'Nome localizado no título. '}Datas citadas: {snapshot.dateMentions.join(' · ')||'Não identificadas'}.</p>
                      <p className="text-slate-600">Transcrição não revisada; datas citadas não necessariamente indicam a data do relato.</p>
                      <div className="mt-3 whitespace-pre-wrap break-words text-sm">{snapshot.text||'Sem texto.'}</div>
                    </details>}
                  </div>
                );})}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
