import { canUseStaffReport } from '../lib/meetingReport';
import { scopeDataset, type ClassScope } from '../lib/classScope';
import { CouncilClosing } from './CouncilClosing';
import { councilDueLabel, lessonsForCouncil, type CouncilDecisionDraft } from '../lib/councilDecision';
import { StudentMeetingReports } from './StudentMeetingReports';
import { InstitutionalExport } from './InstitutionalExport';
import { getTodayIso, formatSchoolDate } from '../lib/schoolDate';
import React, { useMemo, useState } from 'react';
import { CheckCircle2, Printer } from 'lucide-react';
import type { ClassCode, HubDataset, StaffRole, Student } from '../types/pedagogical';
import {
  canViewTimelineRecord,
  canViewAlert,
  canEditSupportPlans,
  isFollowUpOverdue,
  MILESTONE_STATUS_LABELS,
  TIMELINE_CATEGORY_LABELS,
} from '../lib/pedagogicalLogic';

interface RadarReportsViewProps {
  dataset: HubDataset;
  activeRole: StaffRole;
  currentUserUid: string;
  initialReportStudentId?: string | null;
  institutionalMode?:boolean;
  guideMode?: 'council';
  scope?: ClassScope;
  section?: 'radar'|'reports'|'both';
  onOpenReports?:()=>void;
  onSelectStudent: (student: Student) => void;
  onResolveFollowUp: (recordId: string) => void;
  onSaveCouncilDecision:(draft:CouncilDecisionDraft,existingId?:string)=>string|undefined;
  onConvokeSupport: (student: Student, subject: string) => void;
  onLogReportExport: (title: string, targetId: string) => void;
}

export const RadarReportsView: React.FC<RadarReportsViewProps> = ({
  dataset: fullDataset,
  activeRole,
  currentUserUid,
  initialReportStudentId,
  institutionalMode=false,
  guideMode,
  scope='ALL',
  section='both',
  onOpenReports,
  onSelectStudent,
  onResolveFollowUp,
  onSaveCouncilDecision,
  onConvokeSupport,
  onLogReportExport,
}) => {
  const dataset=useMemo(()=>scopeDataset(fullDataset,scope),[fullDataset,scope]);
  const [reportMode, setReportMode] = useState<'family' | 'batch' | 'council' | 'dietary'>(guideMode==='council'?'council':'family');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialReportStudentId || (section==='both'?dataset.students[0]?.id:'') || ''
  );
  const [selectedClassCode, setSelectedClassCode] = useState<ClassCode>(scope==='ALL'?(dataset.classes[0]?.code??'1MIN1'):scope);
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
  const reportStudent = studentMap.get(selectedStudentId) || (reportMode==='batch'||section==='both'?dataset.students[0]:undefined);

  const classCouncilStudents = useMemo(
    () => dataset.students.filter((s) => s.classCode === selectedClassCode),
    [dataset.students, selectedClassCode]
  );

  const councilDecisions = useMemo(()=>lessonsForCouncil(dataset,selectedClassCode,activeRole),
    [dataset,selectedClassCode,activeRole]);

  const handlePrintReport = () => {
    if (reportMode==='family'||reportMode==='batch') return;
    const label = reportMode === 'dietary' ? 'Orientações alimentares para eventos' : `Resumo de Conselho — Turma ${selectedClassCode}`;
    if (dataset.sourceMode === 'local' && !window.confirm('Confirme que o destinatário é autorizado. O PDF fica fora do cofre local.')) return;
    if (reportMode === 'dietary' && activeRole !== 'coordenacao') return;
    onLogReportExport(label, reportMode==='dietary'?'orientacoes-eventos':selectedClassCode);
    setPrintNotice(`Relatório preparado e auditado (${label}).`);
    window.setTimeout(() => setPrintNotice(null), 4000);
    window.print();
  };

  return (
    <div className="space-y-8">
      {/* Pedagogical Radar Queues */}
      {section==='radar'&&<header className="page-heading no-print"><div><h1>Radar pedagógico</h1><p>Prioridades que precisam de acompanhamento.</p></div><button className="notebook-secondary" onClick={onOpenReports}>Abrir relatórios</button></header>}
      {!guideMode && section!=='reports' && <section className="grid grid-cols-1 xl:grid-cols-3 gap-5 no-print">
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
                  {activeRole !== 'professor' && (!rec.councilDecision || activeRole==='coordenacao') && (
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
      {section!=='radar' && (institutionalMode ? <InstitutionalExport role={activeRole} students={fullDataset.students} scope={scope}/> : <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-only-container">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Relatórios e pautas de reunião
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prepare a reunião de um estudante, baixe PDFs ou imprima o resumo do Conselho de Classe.
            </p>
          </div>

          {(reportMode==='council'||reportMode==='dietary')&&<button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Imprimir / Exportar PDF
          </button>}
        </div>

        {/* Report Controls */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-4 no-print">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setReportMode('family')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportMode === 'family'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Relatório individual
            </button>
            {section==='reports'&&canUseStaffReport(activeRole)&&<button type="button" aria-pressed={reportMode==='batch'} onClick={()=>setReportMode('batch')} className={`px-3 py-1.5 text-xs font-medium rounded-md ${reportMode==='batch'?'bg-white text-slate-900 shadow-xs':'text-slate-600 hover:text-slate-900'}`}>PDFs por turma (ZIP)</button>}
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
            <div className="min-w-0 max-w-full">
              <div className="min-w-0">
                <label htmlFor="report-student-select" className="block text-xs font-semibold mb-1">
                  Selecionar estudante para pauta
                </label>
                <select
                  id="report-student-select"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="max-w-full px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {section!=='both'&&<option value="">Escolha um estudante</option>}
                  {dataset.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.classCode} · {s.raCode})
                    </option>
                  ))}
                </select>
              </div>


            </div>
          ) : reportMode === 'council' ? (
            <div>
              <label htmlFor="report-class-select" className="block text-xs font-semibold mb-1">
                Selecionar turma para Conselho de Classe
              </label>
              <select
                id="report-class-select"
                value={selectedClassCode}
                onChange={(e) => setSelectedClassCode(e.target.value as ClassCode)}
                className="max-w-full px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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

        {reportMode==='council'&&<CouncilClosing key={activeRole+'-'+selectedClassCode+'-'+(dataset.sourceMode??'demo')}
          students={classCouncilStudents} decisions={councilDecisions} canEdit={activeRole==='coordenacao'}
          onSave={onSaveCouncilDecision} onResolve={onResolveFollowUp} privateMode={dataset.sourceMode==='local'}/>}
        {/* Printable Document Preview */}
        {(reportMode==='family'||reportMode==='batch') ? (
          reportStudent ? <StudentMeetingReports key={activeRole+'-'+(dataset.sourceMode??'demo')+'-'+reportStudent.id+'-'+reportMode}
            dataset={fullDataset} scope={scope} mode={section==='both'?'both':reportMode==='batch'?'batch':'single'} role={activeRole} student={reportStudent} onLogReportExport={onLogReportExport}/>
            : <p className="p-6 text-sm">{dataset.students.length ? 'Selecione o estudante para configurar e revisar o relatório.' : 'Nenhum estudante disponível para relatório.'}</p>
        ) : <div className="p-6 md:p-8 space-y-6" data-testid="printable-report-preview">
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
          ) : (
            <>
              <div className="flex items-start justify-between pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Mentoria360 · Resumo para Conselho de Classe
                  </p>
                  <h3 className="mt-1 text-xl font-semibold text-slate-900">
                    Turma {selectedClassCode==='SEM_TURMA'?'Sem turma':selectedClassCode} — {classCouncilStudents.length} Estudantes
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
              <section aria-label="Decisões na pauta" className="space-y-3">
                <div className="border-b border-slate-200 pb-2">
                  <h4 className="text-base font-semibold text-[#193c35]">Decisões e próximos passos</h4>
                  <p className="text-xs text-slate-600">Circulação interna. Inclui decisões em aberto e concluídas desta turma.</p>
                </div>
                {!councilDecisions.length&&<p className="text-xs text-slate-600">Nenhuma decisão registrada para esta turma.</p>}
                {councilDecisions.map(r=><article key={r.id} className="border rounded-lg p-3 space-y-1.5 break-inside-avoid text-sm">
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <strong>{studentMap.get(r.studentId)?.fullName??'Estudante'}</strong>
                    <span className="text-xs text-slate-700">{councilDueLabel(r)}</span>
                  </header>
                  <p className="text-xs text-slate-600">{r.councilDecision?.term}º trimestre · {r.councilDecision?.subject} · {formatSchoolDate(r.occurredAt.slice(0,10))}</p>
                  <p className="whitespace-pre-wrap break-words"><strong>Decisão:</strong> {r.summary}</p>
                  <p className="whitespace-pre-wrap break-words"><strong>Próxima ação:</strong> {r.actionItems}</p>
                  <p className="text-xs text-slate-700"><strong>Responsável:</strong> {r.followUpOwner||'Não informado'} · <strong>Prazo:</strong> {r.followUpDate?formatSchoolDate(r.followUpDate):'Sem prazo'}</p>
                </article>)}
              </section>
            </>
          )}
        </div>}
      </section>)}
    </div>
  );
};
