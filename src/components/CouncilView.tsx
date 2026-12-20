import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { ClassCode, HubDataset, StaffRole, Student, TeamMember } from '../types/pedagogical';
import { canEditSupportPlans, MILESTONE_STATUS_LABELS } from '../lib/pedagogicalLogic';
import { councilDueLabel, lessonsForCouncil, type CouncilDecisionDraft } from '../lib/councilDecision';
import { formatSchoolDate } from '../lib/schoolDate';
import { classLabel } from '../lib/text';
import { CouncilClosing } from './CouncilClosing';
import { InstitutionalExport } from './InstitutionalExport';
import { PageHelp } from './ui';

type Props = {
  dataset: HubDataset; classFilter: ClassCode | 'ALL'; onClassFilterChange: (code: ClassCode | 'ALL') => void;
  role: StaffRole; today: string; institutional: boolean;
  onOpenStudent: (student: Student) => void;
  onConvokeSupport: (student: Student, subject: string) => void;
  onSaveCouncilDecision: (draft: CouncilDecisionDraft, existingId?: string) => string | undefined;
  onResolveFollowUp: (recordId: string) => void;
  onLogReportExport: (title: string, targetId: string) => void;
  me?: TeamMember;
};

export function CouncilView({ dataset, classFilter, onClassFilterChange, role, today, institutional, onOpenStudent, onConvokeSupport, onSaveCouncilDecision, onResolveFollowUp, onLogReportExport, me }: Props) {
  const mine = dataset.classes.find(c => me?.classCodes.includes(c.code));
  const classCode: ClassCode = classFilter === 'ALL' ? (mine?.code ?? dataset.classes[0]?.code ?? '1MIN1') : classFilter;
  const [subjects, setSubjects] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const students = useMemo(() => dataset.students.filter(s => s.classCode === classCode), [dataset.students, classCode]);
  const byId = useMemo(() => new Map(dataset.students.map(s => [s.id, s])), [dataset.students]);
  const queue = useMemo(() => {
    const supported = new Set(dataset.supportPlans.filter(p => p.status !== 'concluido').map(p => p.studentId));
    return students.filter(s => s.status === 'ativo' && s.councilAlert && !supported.has(s.id));
  }, [students, dataset.supportPlans]);
  const decisions = useMemo(() => lessonsForCouncil(dataset, classCode, role), [dataset, classCode, role]);
  const local = dataset.sourceMode === 'local';

  const print = () => {
    if (local && !window.confirm('Confirme que os destinatários são autorizados. O PDF fica fora do cofre local.')) return;
    const label = `Pauta do Conselho de Classe — Turma ${classLabel(classCode)}`;
    onLogReportExport(label, classCode);
    setNotice('Pauta preparada e registrada na auditoria.');
    window.setTimeout(() => setNotice(''), 4000);
    window.print();
  };

  return <section className="page council-page print-only-container" aria-labelledby="council-title">
    <header className="page-head no-print">
      <div className="min-w-0">
        <p className="page-kicker">Conselho de classe</p>
        <h1 id="council-title">Conselho da turma {classLabel(classCode)}</h1>
        <p className="page-description">Quem precisa de apoio, decisões com responsável e prazo, e a pauta para imprimir.</p>
        <PageHelp screen="council" />
      </div>
      <div className="page-actions">
        <label className="inline-field">Turma do conselho
          <select value={classCode} onChange={e => onClassFilterChange(e.target.value as ClassCode)}>
            {dataset.classes.map(c => <option key={c.code} value={c.code}>{classLabel(c.code)} ({c.studentCount})</option>)}
          </select>
        </label>
        {!institutional && <button type="button" className="btn btn-secondary" onClick={print}><Printer size={16} aria-hidden="true" /> Imprimir pauta</button>}
      </div>
    </header>
    {notice && <p role="status" className="notice notice-ok no-print">{notice}</p>}

    {institutional ? <InstitutionalExport role={role} students={dataset.students} scope={classCode} /> : <>
      <section className="card no-print" aria-labelledby="council-queue-title">
        <div className="card-head"><div><h2 id="council-queue-title">Sinalizados sem apoio</h2><p>O conselho indicou acompanhamento, mas ainda não há apoio ativo.</p></div>
          <span className="count-badge" data-tone={queue.length ? 'danger' : undefined}>{queue.length}</span></div>
        {!queue.length ? <p className="muted-block">Todos os estudantes com sinalização de conselho já possuem apoio registrado.</p> :
          <ul className="item-list">{queue.map(student => <li key={student.id} className="queue-item">
            <div className="min-w-0">
              <button type="button" className="item-title" onClick={() => onOpenStudent(student)}>{student.fullName}</button>
              <p className="item-text">{student.councilSummary || 'Sem resumo do conselho.'}</p>
            </div>
            {canEditSupportPlans(role) && <form className="queue-form" onSubmit={e => { e.preventDefault(); const subject = subjects[student.id]?.trim(); if (subject) onConvokeSupport(student, subject); }}>
              <label className="field field-inline"><span>Disciplina</span>
                <input maxLength={80} required placeholder="Ex.: Matemática" value={subjects[student.id] ?? ''} onChange={e => setSubjects({ ...subjects, [student.id]: e.target.value })} /></label>
              <button className="btn btn-primary btn-sm" type="submit">Convocar para apoio</button>
            </form>}
          </li>)}</ul>}
      </section>

      <CouncilClosing key={role + '-' + classCode + '-' + (dataset.sourceMode ?? 'demo')} students={students} decisions={decisions} team={dataset.team} me={me}
        canEdit={role === 'coordenacao'} onSave={onSaveCouncilDecision} onResolve={onResolveFollowUp} privateMode={local} />

      <section className="card report-preview" data-testid="printable-report-preview" aria-labelledby="pauta-title">
        <div className="report-brand">
          <img src="/brand/positivo-internacional.jpg" alt="" />
          <div><strong>Colégio Positivo Internacional</strong><p>Mentoria360 · {local ? 'Uso restrito' : 'Dados fictícios'}</p></div>
        </div>
        <div className="report-title-row">
          <div><p className="item-meta">Pauta do Conselho de Classe</p><h2 id="pauta-title">Turma {classLabel(classCode)} — {students.length} estudantes</h2></div>
          <span className="item-meta">{formatSchoolDate(today)}</span>
        </div>
        <div className="grid-wrap">
          <table className="plain-table">
            <thead><tr><th>Estudante</th><th>RA</th><th>Projeto</th><th>Sinalização do conselho</th></tr></thead>
            <tbody>{students.map(s => {
              const ms = dataset.milestones.find(m => m.studentId === s.id);
              return <tr key={s.id}><td>{s.fullName}</td><td>{s.raCode || '—'}</td><td>{ms ? MILESTONE_STATUS_LABELS[ms.stageStatus] : '—'}</td><td>{s.councilAlert ? 'Acompanhamento indicado' : 'Sem sinalização registrada'}</td></tr>;
            })}</tbody>
          </table>
        </div>
        <section aria-label="Decisões na pauta" className="stack">
          <div><h3 className="section-title">Decisões e próximos passos</h3><p className="item-meta">Circulação interna. Inclui decisões em aberto e concluídas desta turma.</p></div>
          {!decisions.length && <p className="item-meta">Nenhuma decisão registrada para esta turma.</p>}
          {decisions.map(r => <article key={r.id} className="decision">
            <header><strong>{byId.get(r.studentId)?.fullName ?? 'Estudante'}</strong><span className="item-meta">{councilDueLabel(r)}</span></header>
            <p className="item-meta">{r.councilDecision?.term}º trimestre · {r.councilDecision?.subject} · {formatSchoolDate(r.occurredAt.slice(0, 10))}</p>
            <p><strong>Decisão:</strong> {r.summary}</p>
            <p><strong>Próxima ação:</strong> {r.actionItems}</p>
            <p className="item-meta"><strong>Responsável:</strong> {r.followUpOwner || 'Não informado'} · <strong>Prazo:</strong> {r.followUpDate ? formatSchoolDate(r.followUpDate) : 'Sem prazo'}</p>
          </article>)}
        </section>
      </section>
    </>}
  </section>;
}
