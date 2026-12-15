import { InstitutionalExport } from './InstitutionalExport';
import { getTodayIso, formatSchoolDate } from '../lib/schoolDate';
import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Printer } from 'lucide-react';
import type { ClassCode, HubDataset, StaffRole, Student } from '../types/pedagogical';
import {
  buildSanitizedFamilyReport,
  canViewTimelineRecord,
  canViewAlert,
  canEditSupportPlans,
  isFollowUpOverdue,
  MILESTONE_STATUS_LABELS,
  MILESTONE_TYPE_LABELS,
  SUPPORT_STATUS_LABELS,
  TIMELINE_CATEGORY_LABELS,
} from '../lib/pedagogicalLogic';

interface RadarReportsViewProps {
  dataset: HubDataset;
  activeRole: StaffRole;
  currentUserUid: string;
  initialReportStudentId?: string | null;
  institutionalMode?:boolean;
  guideMode?: 'council';
  onSelectStudent: (student: Student) => void;
  onResolveFollowUp: (recordId: string) => void;
  onConvokeSupport: (student: Student, subject: string) => void;
  onLogReportExport: (title: string, targetId: string) => void;
}

export const RadarReportsView: React.FC<RadarReportsViewProps> = ({
  dataset,
  activeRole,
  currentUserUid,
  initialReportStudentId,
  institutionalMode=false,
  guideMode,
  onSelectStudent,
  onResolveFollowUp,
  onConvokeSupport,
  onLogReportExport,
}) => {
  const [reportMode, setReportMode] = useState<'family' | 'council' | 'dietary'>('family');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialReportStudentId || dataset.students[0]?.id || ''
  );
  const [selectedClassCode, setSelectedClassCode] = useState<ClassCode>('1MIN1');
  const privacyMask = true;
  const [subjects, setSubjects] = useState<Record<string,string>>({});
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (guideMode) {
      setReportMode(guideMode);
      setSelectedClassCode('2MIN1');
    } else if (initialReportStudentId) {
      setSelectedStudentId(initialReportStudentId);
      setReportMode('family');
    }
  }, [initialReportStudentId, guideMode]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of dataset.students) map.set(s.id, s);
    return map;
  }, [dataset.students]);

  // Queue 1: Students with Council Drop and NO active support plan
  const councilWithoutSupport = useMemo(() => {
    const studentsWithSupport = new Set(dataset.supportPlans.filter(p=>p.status!=='concluido').map((p) => p.studentId));
    return dataset.students.filter((s) => s.councilAlert && !studentsWithSupport.has(s.id));
  }, [dataset.students, dataset.supportPlans]);

  // Queue 2: Overdue meeting follow-ups visible to active role
  const overdueRecords = useMemo(() => {
    return dataset.timelineRecords
      .filter(
        (r) =>
          canViewTimelineRecord(r, activeRole, currentUserUid) &&
          isFollowUpOverdue(r, getTodayIso())
      )
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  }, [dataset.timelineRecords, activeRole, currentUserUid]);

  // Queue 3: Dietary alerts for school trips/events
  const dietaryAlerts = useMemo(
    () =>
      dataset.alerts.filter(
        (a) => canViewAlert(a,activeRole) && (a.alertType === 'alergia_alimentar' || a.alertType === 'restricao_religiosa')
      ),
    [dataset.alerts,activeRole]
  );

  // Selected student for 1-Click Family Report
  const reportStudent = studentMap.get(selectedStudentId) || dataset.students[0];

  const familyReport = useMemo(() => {
    if (!reportStudent) return null;
    return buildSanitizedFamilyReport({
      student: reportStudent,
      milestones: dataset.milestones.filter((m) => m.studentId === reportStudent.id),
      supportPlans: dataset.supportPlans.filter((p) => p.studentId === reportStudent.id),
      timelineRecords: dataset.timelineRecords.filter((r) => r.studentId === reportStudent.id),
      alerts: dataset.alerts.filter((a) => a.studentId === reportStudent.id),
      peiRecord: dataset.peiRecords[reportStudent.id],
      privacyMask,
      role: activeRole,
    });
  }, [reportStudent, dataset, privacyMask, activeRole]);

  const classCouncilStudents = useMemo(
    () => dataset.students.filter((s) => s.classCode === selectedClassCode),
    [dataset.students, selectedClassCode]
  );

  const handlePrintReport = () => {
    const label =
      reportMode === 'family' && reportStudent
        ? `Pauta de Família — ${reportStudent.fullName} (Máscara LGPD: ${privacyMask ? 'Ativa' : 'Desativada'})`
        : reportMode === 'dietary' ? 'Orientações alimentares para eventos' : `Resumo de Conselho — Turma ${selectedClassCode}`;
    if (dataset.sourceMode === 'local' && !window.confirm('Confirme que o destinatário é autorizado. O PDF fica fora do cofre local.')) return;
    if (reportMode === 'dietary' && activeRole !== 'coordenacao') return;
    onLogReportExport(label, reportMode === 'family' ? reportStudent?.id || '' : reportMode==='dietary'?'orientacoes-eventos':selectedClassCode);
    setPrintNotice(`Relatório preparado e auditado (${label}).`);
    window.setTimeout(() => setPrintNotice(null), 4000);
    window.print();
  };

  return (
    <div className="space-y-8">
      {/* Pedagogical Radar Queues */}
      {!guideMode && <section className="grid grid-cols-1 xl:grid-cols-3 gap-5 no-print">
        {/* Queue 1: Council drop without support */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Queda em Conselho sem Apoio
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Prioridade imediata de convocação
              </p>
            </div>
            <span className="text-sm font-mono font-semibold text-red-700 tabular-nums">
              {councilWithoutSupport.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-80 overflow-y-auto">
            {councilWithoutSupport.map((student) => (
              <div key={student.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student)}
                    className="text-left text-xs font-semibold text-slate-900 hover:text-blue-700"
                  >
                    {student.fullName}
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {student.classCode}
                  </span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{student.councilSummary}</p>
                <div className="flex items-center gap-3 pt-1">
                  {canEditSupportPlans(activeRole) && <form className="flex flex-wrap items-center gap-2" onSubmit={(event)=>{
                    event.preventDefault();
                    const subject=subjects[student.id]?.trim();
                    if(subject) onConvokeSupport(student,subject);
                  }}>
                    <label className="text-xs">Disciplina
                      <input maxLength={80} required value={subjects[student.id]??''} onChange={e=>setSubjects({...subjects,[student.id]:e.target.value})} className="ml-1 rounded border border-slate-300 p-1 w-28" />
                    </label>
                    <button className="text-xs font-medium text-blue-700" type="submit">Convocar para apoio</button>
                  </form>}
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student)}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Abrir ficha
                  </button>
                </div>
              </div>
            ))}
            {councilWithoutSupport.length === 0 && (
              <p className="p-6 text-xs text-slate-500 text-center">
                Todos os estudantes com sinalização de conselho já possuem apoio registrado.
              </p>
            )}
          </div>
        </div>

        {/* Queue 2: Overdue Follow-ups */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Encaminhamentos Vencidos
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Prazo anterior a {formatSchoolDate(getTodayIso())}
              </p>
            </div>
            <span
              className="text-sm font-mono font-semibold text-amber-700 tabular-nums"
              data-testid="radar-overdue-count"
            >
              {overdueRecords.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-80 overflow-y-auto">
            {overdueRecords.slice(0, 12).map((rec) => {
              const stu = studentMap.get(rec.studentId);
              if (!stu) return null;
              return (
                <div key={rec.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectStudent(stu)}
                      className="text-xs font-semibold text-slate-900 hover:text-blue-700 truncate"
                    >
                      {stu.fullName}
                    </button>
                    <span className="text-[11px] font-mono text-red-700 tabular-nums shrink-0">
                      {rec.followUpDate}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {TIMELINE_CATEGORY_LABELS[rec.category]} · {stu.classCode}
                  </p>
                  <p className="text-xs text-slate-700 line-clamp-2">{rec.actionItems}</p>
                  {activeRole !== 'professor' && (
                    <button
                      type="button"
                      onClick={() => onResolveFollowUp(rec.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 pt-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Marcar resolvido
                    </button>
                  )}
                </div>
              );
            })}
            {overdueRecords.length === 0 && (
              <p className="p-6 text-xs text-slate-500 text-center">
                Nenhum encaminhamento vencido para o seu nível de acesso.
              </p>
            )}
          </div>
        </div>

        {/* Queue 3: Dietary Alerts for Events */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Restrições Alimentares (Eventos)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lista segura para saídas pedagógicas
              </p>
            </div>
            <span className="text-sm font-mono font-semibold text-slate-800 tabular-nums">
              {dietaryAlerts.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-80 overflow-y-auto">
            {dietaryAlerts.map((alert) => (
              <div key={alert.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{alert.studentName}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{alert.classCode}</span>
                </div>
                <p className="text-xs text-slate-600">{alert.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {/* 1-Click Printable / PDF Report Generator */}
      {institutionalMode ? <InstitutionalExport role={activeRole} students={dataset.students}/> : <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-only-container">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Exportação 1-Clique (PDF / Imprimível com Máscara LGPD)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gera pauta limpa para reunião com família ou resumo consolidado para Conselho de
              Classe filtrando automaticamente registros sigilosos.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Imprimir / Exportar PDF
          </button>
        </div>

        {/* Report Controls */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-4 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setReportMode('family')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportMode === 'family'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pauta de Reunião com Família
            </button>
            <button
              type="button"
              onClick={() => setReportMode('council')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportMode === 'council'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Resumo para Conselho de Classe
            </button>
            {activeRole==='coordenacao'&& <button type="button" onClick={()=>setReportMode('dietary')} className="rounded px-3 py-1 text-xs">Orientações alimentares</button>}
          </div>

          {reportMode === 'family' ? (
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label htmlFor="report-student-select" className="sr-only">
                  Selecionar estudante para pauta
                </label>
                <select
                  id="report-student-select"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {dataset.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.classCode} · {s.raCode})
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-xs text-slate-700">Máscara LGPD obrigatória neste relatório.</span>
            </div>
          ) : reportMode === 'council' ? (
            <div>
              <label htmlFor="report-class-select" className="sr-only">
                Selecionar turma para Conselho de Classe
              </label>
              <select
                id="report-class-select"
                value={selectedClassCode}
                onChange={(e) => setSelectedClassCode(e.target.value as ClassCode)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {dataset.classes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label} ({c.studentCount} estudantes)
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {printNotice && (
          <div className="px-5 py-2.5 bg-blue-50 border-b border-blue-100 text-xs font-medium text-blue-800 no-print">
            {printNotice}
          </div>
        )}

        {/* Printable Document Preview */}
        <div className="p-6 md:p-8 space-y-6" data-testid="printable-report-preview">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <img src="/brand/positivo-internacional.jpg" alt="" className="w-12 h-12 object-contain" />
            <div><strong>Colégio Positivo Internacional</strong><p className="text-xs text-slate-600">Mentoria360 · {dataset.sourceMode === 'local' ? 'Uso restrito' : 'Dados fictícios'}</p></div>
          </div>
          {reportMode === 'dietary' && activeRole==='coordenacao' ? (
            <div>
              <h3 className="font-semibold">Orientações alimentares para eventos</h3>
              <p className="text-xs text-slate-600">Somente informações necessárias à equipe autorizada. Não compartilhar com famílias ou grupos públicos.</p>
              <ul className="mt-4 divide-y">{dietaryAlerts.map(a=><li key={a.id} className="py-2 text-sm"><strong>{a.studentName} · {a.classCode}</strong><br/>{a.description}</li>)}</ul>
              {dietaryAlerts.length===0&&<p className="mt-4 text-sm">Nenhuma orientação cadastrada.</p>}
            </div>
          ) : reportMode === 'family' && familyReport ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Mentoria360 · Pauta de Reunião com Família
                  </p>
                  <h3 className="mt-1 text-xl font-semibold text-slate-900">
                    {familyReport.student.fullName}
                  </h3>
                  <p className="mt-1 text-xs font-mono text-slate-600 tabular-nums">
                    {familyReport.student.raCode} · Turma {familyReport.student.classCode} (
                    {familyReport.student.programStage}) · {familyReport.student.institutionalEmail}
                  </p>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Emitido em {getTodayIso()}
                </div>
              </div>

              {familyReport.maskedSensitiveCount > 0 && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 text-xs text-slate-700 no-print">
                  <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Proteção LGPD ativa: {familyReport.maskedSensitiveCount} campo(s) sigiloso(s)
                      removido(s) desta pauta.
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      {familyReport.maskedReasons.join(' ')}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200">
                    Interesses, Clubes e Olimpíadas
                  </h4>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div>
                      <dt className="text-slate-500">Áreas de interesse</dt>
                      <dd className="font-medium text-slate-800 mt-0.5">
                        {familyReport.student.areasOfInterest.join(' · ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Clubes e projetos paralelos</dt>
                      <dd className="font-medium text-slate-800 mt-0.5">
                        {familyReport.student.clubs.join(' · ') || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Olimpíadas</dt>
                      <dd className="font-medium text-slate-800 mt-0.5">
                        {familyReport.student.olympiads.join(' · ') || '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200">
                    Jornada de Projetos &amp; Apoios
                  </h4>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {familyReport.milestones.map((m) => (
                      <div key={m.id}>
                        <p className="font-semibold text-slate-900">
                          {MILESTONE_TYPE_LABELS[m.type]} — {MILESTONE_STATUS_LABELS[m.stageStatus]}
                        </p>
                        <p className="text-slate-600">{m.titleOrTopic}</p>
                      </div>
                    ))}
                    {familyReport.supportPlans.map((sp) => (
                      <div key={sp.id}>
                        <p className="font-medium text-slate-800">
                          Apoio em {sp.subject}: {SUPPORT_STATUS_LABELS[sp.status]}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200">
                  Síntese de Acompanhamento e Encaminhamentos ({familyReport.timelineRecords.length})
                </h4>
                <div className="mt-3 divide-y divide-slate-100">
                  {familyReport.timelineRecords.map((rec) => (
                    <div key={rec.id} className="py-3 text-xs space-y-1">
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="font-semibold text-slate-900">
                          {TIMELINE_CATEGORY_LABELS[rec.category]}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{rec.occurredAt}</span>
                      </div>
                      <p className="text-slate-800 leading-relaxed">{rec.summary}</p>
                      <p className="text-slate-600">
                        <strong>Combinado:</strong> {rec.actionItems}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Mentoria360 · Resumo para Conselho de Classe
                  </p>
                  <h3 className="mt-1 text-xl font-semibold text-slate-900">
                    Turma {selectedClassCode} — {classCouncilStudents.length} Estudantes
                  </h3>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {getTodayIso()}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-4">Estudante</th>
                      <th className="py-2 pr-4">RA</th>
                      <th className="py-2 pr-4">Projeto Principal</th>
                      <th className="py-2">Sinalização de Conselho</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classCouncilStudents.map((s) => {
                      const ms = dataset.milestones.find((m) => m.studentId === s.id);
                      return (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">{s.fullName}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-500 tabular-nums">
                            {s.raCode}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-700">
                            {ms ? MILESTONE_STATUS_LABELS[ms.stageStatus] : '—'}
                          </td>
                          <td className="py-2.5 text-slate-700">
                            {s.councilAlert ? 'Acompanhamento indicado' : 'Sem sinalização registrada'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>}
    </div>
  );
};
