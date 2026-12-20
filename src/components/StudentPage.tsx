import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, ExternalLink, Eye, FileText, Lock, Pencil, Plus } from 'lucide-react';
import type { AcademicMilestone, HubDataset, MilestoneStatus, PeiRecord, StaffRole, Student, SupportStatus, TeamMember, TimelineCategory, TimelineRecord } from '../types/pedagogical';
import {
  canEditMilestones, canEditSupportPlans, canViewAlert, canViewPeiFlag, canViewPeiSummary, canViewTimelineRecord,
  getAllowedTimelineCategoriesForRole, isFollowUpOverdue, MILESTONE_STATUS_LABELS, MILESTONE_TYPE_LABELS,
  SUPPORT_STATUS_LABELS, TIMELINE_CATEGORY_LABELS, VISIBILITY_LABELS,
} from '../lib/pedagogicalLogic';
import { canReadSnapshot, documentSnapshot, snapshotStatus } from '../lib/documentSnapshots';
import { CONTACT_LABELS, dueText, shortDate, type StudentCoverage } from '../lib/coverage';
import { classLabel, initials } from '../lib/text';
import { isReviewedDate, reviewableDocument } from '../lib/reviewedDocument';
import { formatSchoolDate } from '../lib/schoolDate';
import { ContactCell, Tabs } from './ui';
import { RecordForm } from './RecordForm';
import { WorkspaceV2, type WorkspaceEntry } from './WorkspaceV2';

type Tab = 'timeline' | 'academic' | 'supports' | 'legacy' | 'source' | 'records';
interface Props {
  student: Student;
  dataset: HubDataset;
  coverage?: StudentCoverage;
  today: string;
  classmates: Student[];
  activeRole: StaffRole;
  currentUserName: string;
  currentUserUid: string;
  backLabel: string;
  openNewRecordInitially?: boolean;
  saveNotice?: string;
  workspace?: { entries: WorkspaceEntry[]; onChange: React.Dispatch<React.SetStateAction<WorkspaceEntry[]>>; privateMode: boolean; linkMode: boolean; shared?: boolean; students: Student[] };
  onBack: () => void;
  onNavigate: (student: Student) => void;
  onCreateTimelineRecord: (record: Omit<TimelineRecord, 'id'>) => void;
  onResolveFollowUp: (recordId: string) => void;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  onUpdateSupportStatus: (planId: string, status: SupportStatus) => void;
  onRequestPei?: (studentId: string) => Promise<PeiRecord | null>;
  onAuditSensitiveView: (student: Student, targetType: string, details: string) => void;
  onOpenFamilyReport: (studentId: string) => void;
  /** Present when this profile may edit the student's registration. */
  onEditStudent?: () => void;
  me?: TeamMember;
  defaultOwner?: string;
}

const ALERT_LABELS = { alergia_alimentar: 'Alergia alimentar', restricao_religiosa: 'Restrição alimentar', alerta_emocional: 'Alerta emocional', acompanhamento_especial: 'Acompanhamento especial' } as const;

export function StudentPage(props: Props) {
  const { student, dataset, coverage, today, classmates, activeRole, currentUserName, currentUserUid, onOpenFamilyReport, onRequestPei } = props;
  const local = dataset.sourceMode === 'local';
  const allowed = getAllowedTimelineCategoriesForRole(activeRole);
  // Base real sem registros no app: começa pela planilha de origem, que é onde está o histórico.
  const [tab, setTab] = useState<Tab>(() => local && !props.openNewRecordInitially
    && !dataset.timelineRecords.some(r => r.studentId === student.id) ? 'source' : 'timeline');
  const [showForm, setShowForm] = useState(Boolean(props.openNewRecordInitially) && allowed.length > 0);
  const [categoryFilter, setCategoryFilter] = useState<TimelineCategory | 'ALL'>('ALL');
  const [copied, setCopied] = useState(false);
  const [peiRevealed, setPeiRevealed] = useState(false);
  const [institutionalPei, setInstitutionalPei] = useState<PeiRecord | null>(null);
  const [peiError, setPeiError] = useState('');
  const [peiBusy, setPeiBusy] = useState(false);

  const milestones = dataset.milestones.filter(m => m.studentId === student.id);
  const supports = dataset.supportPlans.filter(p => p.studentId === student.id);
  const pei = institutionalPei ?? dataset.peiRecords[student.id];
  const links = dataset.legacyLinks.filter(l => l.studentId === student.id);
  const alerts = dataset.alerts.filter(a => a.studentId === student.id && canViewAlert(a, activeRole));
  const allTimeline = useMemo(() => dataset.timelineRecords.filter(r => r.studentId === student.id), [dataset.timelineRecords, student.id]);
  const visible = allTimeline.filter(r => canViewTimelineRecord(r, activeRole, currentUserUid));
  const timeline = visible.filter(r => categoryFilter === 'ALL' || r.category === categoryFilter).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id));
  const hidden = allTimeline.length - visible.length;
  const index = classmates.findIndex(s => s.id === student.id);
  const prev = index > 0 ? classmates[index - 1] : undefined;
  const next = index >= 0 && index < classmates.length - 1 ? classmates[index + 1] : undefined;
  const sourceRows = (dataset.sourceRows ?? []).filter(r => r.studentId === student.id);

  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(student.institutionalEmail); } catch { /* sem área de transferência */ }
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };
  const revealPei = async () => {
    if (onRequestPei) {
      if (peiBusy) return;
      setPeiBusy(true); setPeiError('');
      try { const record = await onRequestPei(student.id); setInstitutionalPei(record); if (record) setPeiRevealed(true); else setPeiError('Nenhum PEI disponível.'); }
      catch { setPeiError('O servidor não confirmou a consulta.'); }
      finally { setPeiBusy(false); }
      return;
    }
    setPeiRevealed(true);
    props.onAuditSensitiveView(student, 'pei_record', `Visualização de resumo clínico de PEI de ${student.fullName} (${student.raCode}).`);
  };
  const startRecord = () => { setTab('timeline'); setShowForm(true); };

  return <section className="page student-page" aria-labelledby="student-title">
    <nav className="student-nav" aria-label="Navegação da ficha">
      <button type="button" className="btn btn-ghost" onClick={props.onBack}><ArrowLeft size={16} aria-hidden="true" /> {props.backLabel}</button>
      {classmates.length > 1 && index >= 0 && <div className="student-nav-steps">
        <button type="button" className="btn btn-ghost btn-sm" disabled={!prev} onClick={() => prev && props.onNavigate(prev)} aria-label={prev ? 'Estudante anterior: ' + prev.fullName : 'Sem estudante anterior'}><ChevronLeft size={16} aria-hidden="true" /> Anterior</button>
        <span className="item-meta">{index + 1} de {classmates.length}</span>
        <button type="button" className="btn btn-ghost btn-sm" disabled={!next} onClick={() => next && props.onNavigate(next)} aria-label={next ? 'Próximo estudante: ' + next.fullName : 'Sem próximo estudante'}>Próximo <ChevronRight size={16} aria-hidden="true" /></button>
      </div>}
    </nav>

    <header className="student-head">
      <div className="student-id">
        <span className="avatar" aria-hidden="true">{initials(student.fullName)}</span>
        <div className="min-w-0">
          <p className="page-kicker">{classLabel(student.classCode)} · {student.programStage}{student.raCode ? ' · RA ' + student.raCode : ''}{student.status !== 'ativo' ? ' · transferido' : ''}</p>
          <h1 id="student-title">{student.fullName}</h1>
          <p className="student-meta">
            {student.institutionalEmail && <button type="button" className="link-btn" onClick={() => void copyEmail()} aria-label={'Copiar e-mail de ' + student.fullName}>
              {student.institutionalEmail} {copied ? <><Check size={14} aria-hidden="true" /> Copiado</> : <Copy size={14} aria-hidden="true" />}</button>}
            {student.areasOfInterest.length > 0 && <span>{student.areasOfInterest.join(' · ')}</span>}
          </p>
        </div>
      </div>
      <div className="page-actions">
        {allowed.length > 0 && <button type="button" className="btn btn-primary" onClick={startRecord}><Plus size={16} aria-hidden="true" /> Registrar</button>}
        {!onRequestPei && <button type="button" className="btn btn-secondary" onClick={() => onOpenFamilyReport(student.id)}><FileText size={16} aria-hidden="true" /> Relatório PDF</button>}
        {props.onEditStudent && <button type="button" className="btn btn-ghost" onClick={props.onEditStudent}><Pencil size={16} aria-hidden="true" /> Editar cadastro</button>}
      </div>
    </header>

    <div className="summary-strip">
      {coverage && (['mentor_chat', 'family_meeting', 'college_meeting'] as const).filter(k => coverage.contacts[k].status !== 'na').map(k =>
        <div key={k}><p className="summary-label">Última conversa · {CONTACT_LABELS[k]}</p><ContactCell info={coverage.contacts[k]} today={today} label={CONTACT_LABELS[k]} /></div>)}
      <div><p className="summary-label">Próximo passo</p>{coverage?.next ? <p className="summary-value"><span className={'due ' + (coverage.next.followUpDate && coverage.next.followUpDate < today ? 'due-late' : '')}>{dueText(coverage.next.followUpDate, today)}</span> <span className="cell-clamp">{coverage.next.actionItems}</span></p> : <p className="summary-value muted">Nada pendente</p>}</div>
      <div><p className="summary-label">Projeto</p><p className="summary-value">{milestones[0] ? <span className={'status-pill status-' + milestones[0].stageStatus}>{MILESTONE_STATUS_LABELS[milestones[0].stageStatus]}</span> : <span className="muted">—</span>}</p></div>
    </div>

    {(alerts.length > 0 || student.councilAlert || (canViewPeiFlag(activeRole) && student.hasPei)) && <p className="signal-row">
      {student.councilAlert && <span className="chip chip-danger">Sinalização do conselho</span>}
      {canViewPeiFlag(activeRole) && student.hasPei && <span className="chip chip-static">{local ? 'PEI na origem' : 'PEI ativo'}</span>}
      {alerts.map(a => <span key={a.id} className={'chip ' + (a.severity === 'critico' ? 'chip-danger' : 'chip-warn')}>{ALERT_LABELS[a.alertType]}</span>)}
    </p>}

    <Tabs label="Seções da ficha" idPrefix="student" value={tab} onChange={setTab} items={[
      { id: 'timeline', label: `Linha do tempo (${visible.length})` },
      { id: 'academic', label: 'Projetos e conselho' },
      { id: 'supports', label: `Apoios e cuidado (${supports.length})` },
      { id: 'legacy', label: `Documentos (${links.length})` },
      { id: 'source', label: 'Planilha de origem', hidden: !local },
      { id: 'records', label: 'Registros detalhados', hidden: !props.workspace },
    ]} />

    <div id="student-panel" role="tabpanel" aria-labelledby={'student-tab-' + tab} className="stack">
      {tab === 'source' && local && <section className="card">
        <div className="card-head"><div><h2>Registros originais da planilha</h2><p>Valores preservados como estavam, sem inferir datas, presença ou diagnóstico. Campo vazio significa não informado.</p></div></div>
        {!sourceRows.length && <p className="muted-block">Nenhuma linha de planilha associada a este estudante.</p>}
        {sourceRows.map(r => <div key={r.sheet + '-' + r.row} className="source-block">
          <p className="item-meta">{r.sheet} · linha {r.row}</p>
          <dl className="source-fields">{r.fields.map(f => <div key={f.cell}><dt>{f.label} <span>({f.cell})</span></dt><dd>{f.value || 'Não informado'}{f.comment && <small>Comentário: {f.comment.text}</small>}{f.link && <small>Link preservado na origem (veja Documentos)</small>}</dd></div>)}</dl>
        </div>)}
      </section>}

      {tab === 'timeline' && <>
        {showForm && <section className="card" aria-label="Novo registro na linha do tempo">
          <div className="card-head"><div><h2>Novo registro</h2><p>Fica na linha do tempo de {student.fullName}.</p></div></div>
          <RecordForm role={activeRole} author={{ uid: currentUserUid, name: currentUserName }} today={today} student={student} saveNotice={props.saveNotice}
            team={dataset.team} me={props.me} defaultOwner={props.defaultOwner}
            onCancel={() => setShowForm(false)} onSubmit={record => { props.onCreateTimelineRecord(record); setShowForm(false); }} />
        </section>}
        <div className="toolbar">
          <label className="toolbar-field">Mostrar
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value as TimelineCategory | 'ALL')}>
              <option value="ALL">Todos os tipos</option>
              {(Object.keys(TIMELINE_CATEGORY_LABELS) as TimelineCategory[]).map(c => <option key={c} value={c}>{TIMELINE_CATEGORY_LABELS[c]}</option>)}
            </select>
          </label>
          {hidden > 0 && <span className="item-meta inline-flex"><Lock size={14} aria-hidden="true" /> {hidden} registro(s) restrito(s) a outro perfil</span>}
          {allowed.length > 0 && !showForm && <button type="button" className="btn btn-secondary toolbar-end" onClick={() => setShowForm(true)}><Plus size={16} aria-hidden="true" /> Novo registro</button>}
        </div>
        <ol className="timeline" data-testid="student-timeline-list">
          {timeline.map(rec => {
            const overdue = isFollowUpOverdue(rec, today);
            const canResolve = activeRole !== 'professor' && (!rec.councilDecision || activeRole === 'coordenacao');
            return <li key={rec.id} className="timeline-item">
              <div className="timeline-head">
                <p><strong>{TIMELINE_CATEGORY_LABELS[rec.category]}</strong> · <time dateTime={rec.occurredAt.slice(0, 10)}>{shortDate(rec.occurredAt, today)}</time> · {rec.authorName}</p>
                <span className={'item-meta' + (rec.visibilityLevel === 'restrito_coordenacao' ? ' text-danger' : '')}>{VISIBILITY_LABELS[rec.visibilityLevel]}</span>
              </div>
              <p className="timeline-text">{rec.summary}</p>
              {rec.actionItems?.trim() && <div className="timeline-next">
                <p><strong>Próximo passo:</strong> {rec.actionItems}{rec.followUpOwner ? ` · ${rec.followUpOwner}` : ''}
                  {rec.followUpDate && <span className={'due ' + (overdue ? 'due-late' : '')}> · {overdue ? 'Venceu ' + shortDate(rec.followUpDate, today) : 'Até ' + shortDate(rec.followUpDate, today)}</span>}</p>
                {rec.followUpStatus === 'resolvido' ? <span className="done"><CheckCircle2 size={15} aria-hidden="true" /> Concluído</span>
                  : canResolve && <button type="button" className="btn btn-ghost btn-sm" onClick={() => props.onResolveFollowUp(rec.id)}>Marcar resolvido</button>}
              </div>}
            </li>;
          })}
          {!timeline.length && <li className="muted-block">{visible.length ? 'Nenhum registro deste tipo.' : 'Nenhum registro ainda. Use Registrar para anotar a primeira conversa.'}</li>}
        </ol>
      </>}

      {tab === 'academic' && <>
        <section className="card">
          <div className="card-head"><div><h2>Projetos obrigatórios</h2><p>{student.programStage === 'MYP' ? 'MYP · Personal Project' : 'DP · CAS e Extended Essay'}</p></div></div>
          {!milestones.length && <p className="muted-block">Nenhum projeto registrado. Use Registros detalhados para cadastrar.</p>}
          <ul className="item-list">{milestones.map((ms: AcademicMilestone) => <li key={ms.id} className="milestone">
            <div className="min-w-0">
              <p className="item-meta">{MILESTONE_TYPE_LABELS[ms.type]}{ms.subjectArea ? ' · ' + ms.subjectArea : ''}</p>
              <p className="item-text"><strong>{ms.titleOrTopic || 'Tema não informado'}</strong></p>
              <p className="item-meta">Supervisão: {ms.supervisorName || 'não informada'}{ms.nextDeadline ? ' · próxima entrega ' + shortDate(ms.nextDeadline, today) : ''}</p>
              {ms.notes && <p className="item-text">{ms.notes}</p>}
            </div>
            {canEditMilestones(activeRole) && !ms.id.startsWith('workspace:') ? <label className="inline-field"><span className="sr-only">Etapa de {MILESTONE_TYPE_LABELS[ms.type]}</span>
              <select value={ms.stageStatus} onChange={e => props.onUpdateMilestoneStatus(ms.id, e.target.value as MilestoneStatus)}>
                {(Object.keys(MILESTONE_STATUS_LABELS) as MilestoneStatus[]).map(st => <option key={st} value={st}>{MILESTONE_STATUS_LABELS[st]}</option>)}
              </select></label> : <span className={'status-pill status-' + ms.stageStatus}>{MILESTONE_STATUS_LABELS[ms.stageStatus]}</span>}
          </li>)}</ul>
        </section>
        <section className="card">
          <div className="card-head"><div><h2>Conselho de classe e olimpíadas</h2></div></div>
          <p className="item-text">{student.councilSummary || 'Sem sinalização de conselho registrada.'}</p>
          <p className="item-meta">Olimpíadas: {student.olympiads.length ? student.olympiads.join(' · ') : 'nenhuma registrada'}</p>
          <p className="item-meta">Clubs e atividades: {student.clubs.length ? student.clubs.join(' · ') : 'nenhum informado'}</p>
        </section>
      </>}

      {tab === 'supports' && <>
        <section className="card">
          <div className="card-head"><div><h2>Apoios acadêmicos</h2><p>Convocação e frequência real nas sessões.</p></div></div>
          {!supports.length ? <p className="muted-block">{local ? 'Sem apoio estruturado no app. Veja o texto original em Planilha de origem.' : 'Nenhum apoio ativo.'}</p> :
            <ul className="item-list">{supports.map(plan => <li key={plan.id} className="milestone">
              <div><p className="item-text"><strong>{plan.subject}</strong></p>
                <p className="item-meta">{plan.attendanceRecorded === false ? 'Frequência: sem sessões registradas' : plan.attendanceRecorded ? `Frequência: ${plan.attendanceRate}% das sessões` : `Frequência de exemplo: ${plan.attendanceRate}%`}</p></div>
              {canEditSupportPlans(activeRole) ? <label className="inline-field"><span className="sr-only">Situação do apoio em {plan.subject}</span>
                <select aria-label={`Status do apoio em ${plan.subject}`} value={plan.status} onChange={e => props.onUpdateSupportStatus(plan.id, e.target.value as SupportStatus)}>
                  {(Object.keys(SUPPORT_STATUS_LABELS) as SupportStatus[]).map(st => <option key={st} value={st}>{SUPPORT_STATUS_LABELS[st]}</option>)}
                </select></label> : <span className="item-meta">{SUPPORT_STATUS_LABELS[plan.status]}</span>}
            </li>)}</ul>}
        </section>
        <section className="card">
          <div className="card-head"><div><h2>PEI e cuidados</h2><p>Informações protegidas. Toda consulta ao PEI fica registrada.</p></div></div>
          {peiError && <p role="status" className="item-meta">{peiError}</p>}
          {student.hasPei || (onRequestPei && canViewPeiSummary(activeRole)) ? (
            canViewPeiSummary(activeRole) && (pei || onRequestPei) ? (!peiRevealed
              ? <div className="notice notice-row"><span>Resumo do PEI protegido. A consulta será registrada na auditoria.</span>
                <button type="button" className="btn btn-secondary btn-sm" disabled={peiBusy} onClick={() => void revealPei()}><Eye size={15} aria-hidden="true" /> {peiBusy ? 'Consultando...' : 'Revelar PEI'}</button></div>
              : <div className="notice"><p><strong>Resumo do PEI</strong> (revisado em {pei?.lastReviewDate})</p><p>{pei?.peiSummary}</p><p><strong>Acomodações:</strong> {pei?.accommodations}</p></div>)
              : <p className="notice"><Lock size={14} aria-hidden="true" /> Estudante com PEI ativo. O detalhamento é restrito à coordenação.</p>
          ) : <p className="muted-block">Sem PEI cadastrado.</p>}
          {alerts.length > 0 && <ul className="item-list compact">{alerts.map(a => <li key={a.id}><p className="item-text"><strong>{ALERT_LABELS[a.alertType]}:</strong> {a.description}</p></li>)}</ul>}
        </section>
      </>}

      {tab === 'legacy' && <section className="card">
        <div className="card-head"><div><h2>Documentos</h2><p>{local ? 'Documentos linkados nas planilhas e situação da leitura. Textos não revisados ficam só no cofre da coordenação.' : 'Atalhos fictícios que simulam os documentos antigos.'}</p></div></div>
        {!links.length && <p className="muted-block">Nenhum documento associado.</p>}
        <ul className="item-list">{links.map(link => {
          const snapshot = documentSnapshot(dataset, link);
          const canRead = canReadSnapshot(activeRole, dataset, window.location.hostname);
          const summaries = dataset.timelineRecords.filter(r => r.reviewedSourceLinkId === link.id && r.studentId === student.id)
            .map(r => r.occurredAt.slice(0, 10)).sort();
          return <li key={link.id} className="doc-item">
            <div className="doc-row">
              <div className="min-w-0"><p className="item-text"><strong>{link.title}</strong></p>
                <p className="item-meta">{link.category} · {local ? snapshotStatus(snapshot) : `Migrado em ${shortDate(link.migratedAt, today)}`}
                  {summaries.length > 0 && ` · ${summaries.length} ${summaries.length === 1 ? 'resumo registrado' : 'resumos registrados'}`}</p></div>
              {snapshot?.status !== 'held' && <a className="btn btn-ghost btn-sm" href={link.googleDocUrl} target="_blank" rel="noopener noreferrer">Abrir Doc <ExternalLink size={14} aria-hidden="true" /></a>}
            </div>
            {canRead && snapshot?.status === 'read' && <details className="doc-snapshot">
              <summary>Ler documento — {snapshot.hasContent ? 'texto de origem' : 'modelo'}</summary>
              <p className="item-meta">{snapshot.identity === 'row_only' ? 'Identidade precisa de conferência. ' : 'Nome localizado no título. '}Datas citadas: {snapshot.dateMentions.join(' · ') || 'Não identificadas'}.</p>
              <p className="item-meta">Transcrição não revisada; datas citadas não indicam necessariamente a data do relato.</p>
              <div className="doc-text">{snapshot.text || 'Sem texto.'}</div>
              {reviewableDocument(dataset, activeRole, student.id, link.id) && <ReviewDocumentForm
                key={link.id} today={today} saveNotice={props.saveNotice}
                existing={summaries.map(d => formatSchoolDate(d))}
                onSave={(occurredAt, summary) => {
                  const origin = reviewableDocument(dataset, activeRole, student.id, link.id);
                  if (!origin) return;
                  props.onCreateTimelineRecord({
                    studentId: student.id, classCode: student.classCode,
                    authorUid: currentUserUid, authorName: currentUserName,
                    category: origin.category, occurredAt, summary,
                    visibilityLevel: 'mentoria', actionItems: '', followUpDate: '',
                    followUpStatus: 'resolvido', reviewedSourceLinkId: link.id,
                  });
                  setTab('timeline');
                  setCategoryFilter('ALL');
                }} />}
            </details>}
          </li>;
        })}</ul>
      </section>}

      {tab === 'records' && props.workspace && <WorkspaceV2 key={student.id} compact fixedStudentId={student.id} privateMode={props.workspace.privateMode} linkMode={props.workspace.linkMode} shared={props.workspace.shared}
        students={props.workspace.students} role={activeRole} entries={props.workspace.entries} onChange={props.workspace.onChange} />}
    </div>
  </section>;
}


function ReviewDocumentForm({ today, saveNotice, existing, onSave }: {
  today: string; saveNotice?: string; existing: string[]; onSave: (date: string, summary: string) => void;
}) {
  const [date, setDate] = useState('');
  const [summary, setSummary] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return <form className="doc-snapshot doc-review-form" aria-label="Revisar documento para a linha do tempo" onSubmit={event => {
    event.preventDefault();
    if (confirmed && isReviewedDate(date, today) && summary.trim()) onSave(date, summary.trim());
  }}>
    <p className="item-meta">Escreva um resumo pedagógico, sem copiar o documento inteiro nem incluir dados de saúde, PEI ou ocorrências. Este registro pode entrar no relatório interno, mas não na pauta da família.</p>
    {existing.length > 0 && <p className="item-meta" data-testid="doc-review-existing">Já registrados deste documento: {existing.join(', ')}. Confira antes para não repetir um relato.</p>}
    <label>Data confirmada do relato <input type="date" required max={today} value={date} onChange={event => setDate(event.target.value)} /></label>
    <label>Resumo revisado <textarea required maxLength={2500} rows={4} value={summary} onChange={event => setSummary(event.target.value)} /></label>
    <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> Conferi a identidade do estudante e a data do relato.</label>
    <button type="submit" className="btn btn-secondary btn-sm" disabled={!confirmed || !isReviewedDate(date, today) || !summary.trim()}>Registrar resumo interno</button>
    {saveNotice && <p className="item-meta">{saveNotice}</p>}
  </form>;
}
