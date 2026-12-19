import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarClock, MessageCircleOff, Plus, Search, Users } from 'lucide-react';
import { ALL_DATES, countFollowUps, makeFollowUpRows, type DueBucket } from '../lib/followUps';
import { needsContact, relativeDays, summarizeCoverage, type StudentCoverage } from '../lib/coverage';
import { classLabel, foldText } from '../lib/text';
import type { ClassCode, HubDataset, StaffRole, Student, TimelineRecord } from '../types/pedagogical';
import { FollowUpList } from './FollowUpList';

type Props = {
  dataset: HubDataset; role: StaffRole; today: string; mode: 'demo' | 'local' | 'invite' | 'institutional';
  coverage: Map<string, StudentCoverage>; target: number; currentUserName: string; canRecord: boolean;
  onOpenStudent: (student: Student) => void;
  onOpenClass: (code: ClassCode | 'ALL', focus?: 'no-contact') => void;
  onOpenCouncil: () => void;
  onNewRecord: () => void;
  onResolve: (record: TimelineRecord) => void;
  canResolve: (record: TimelineRecord) => boolean;
};
const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export function HomeView({ dataset, role, today, mode, coverage, target, currentUserName, canRecord, onOpenStudent, onOpenClass, onOpenCouncil, onNewRecord, onResolve, canResolve }: Props) {
  const [bucket, setBucket] = useState<DueBucket | typeof ALL_DATES>(ALL_DATES);
  const [query, setQuery] = useState('');
  const active = useMemo(() => dataset.students.filter(s => s.status === 'ativo'), [dataset.students]);
  const counts = useMemo(() => countFollowUps(makeFollowUpRows(dataset, role)), [dataset, role]);
  const summary = summarizeCoverage(active, coverage);
  const councilWithoutSupport = useMemo(() => {
    const supported = new Set(dataset.supportPlans.filter(p => p.status !== 'concluido').map(p => p.studentId));
    return active.filter(s => s.councilAlert && !supported.has(s.id)).length;
  }, [active, dataset.supportPlans]);
  const needing = active.map(s => ({ s, c: coverage.get(s.id)! })).filter(x => x.c && needsContact(x.c.contacts.mentor_chat))
    .sort((a, b) => (b.c.contacts.mentor_chat.days ?? 99999) - (a.c.contacts.mentor_chat.days ?? 99999) || a.s.fullName.localeCompare(b.s.fullName, 'pt-BR'));
  const q = foldText(query);
  const matches = q ? dataset.students.filter(s => foldText(`${s.fullName} ${s.raCode} ${s.classCode} ${classLabel(s.classCode)}`).includes(q))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR')) : [];
  const focusList = (next: DueBucket | typeof ALL_DATES) => {
    setBucket(next);
    requestAnimationFrame(() => document.getElementById('follow-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return <section className="page" aria-labelledby="home-title">
    <header className="page-head">
      <div className="min-w-0">
        <p className="page-kicker">{longDate.format(new Date(today + 'T12:00:00Z'))}</p>
        <h1 id="home-title">O que precisa de atenção hoje</h1>
        <p className="page-description">{mode === 'demo' ? 'Demonstração com dados fictícios.' : mode === 'local' ? 'Base real no cofre deste navegador.' : mode === 'invite' ? 'Base real por convite, só nesta sessão.' : 'Sessão institucional.'}</p>
      </div>
      {canRecord && <div className="page-actions"><button type="button" className="btn btn-primary" onClick={onNewRecord}><Plus size={16} aria-hidden="true" /> Novo registro</button></div>}
    </header>

    <div className="search-hero">
      <label htmlFor="home-student-search">Encontrar estudante</label>
      <span className="input-icon input-lg"><Search size={18} aria-hidden="true" />
        <input id="home-student-search" type="search" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome, RA ou turma" /></span>
      {q && <ul aria-label="Resultados de estudantes" className="search-results">
        {matches.slice(0, 8).map(s => <li key={s.id}><button type="button" onClick={() => onOpenStudent(s)}><span>{s.fullName}<small>{classLabel(s.classCode)} · {s.programStage}</small></span><ArrowRight size={16} aria-hidden="true" /></button></li>)}
        {!matches.length && <li className="search-empty">Nenhum estudante encontrado.</li>}
        {matches.length > 8 && <li className="search-empty">Mais {matches.length - 8} resultado(s). Refine a busca.</li>}
      </ul>}
    </div>

    <div className="stat-row">
      <button type="button" className="stat" data-tone={counts.late ? 'danger' : undefined} onClick={() => focusList('late')}>
        <span className="stat-icon"><AlertTriangle size={18} aria-hidden="true" /></span>
        <span className="stat-value">{counts.late}</span><span className="stat-label">Prazos vencidos</span>
      </button>
      <button type="button" className="stat" onClick={() => focusList(counts.today ? 'today' : 'week')}>
        <span className="stat-icon"><CalendarClock size={18} aria-hidden="true" /></span>
        <span className="stat-value">{counts.today + counts.week}</span><span className="stat-label">Vencem nos próximos 7 dias</span>
      </button>
      <button type="button" className="stat" data-tone={summary.late + summary.never ? 'warn' : undefined} onClick={() => onOpenClass('ALL', 'no-contact')}>
        <span className="stat-icon"><MessageCircleOff size={18} aria-hidden="true" /></span>
        <span className="stat-value">{summary.late + summary.never}</span><span className="stat-label">Sem conversa com mentor há mais de {target} dias</span>
      </button>
      <button type="button" className="stat" data-tone={councilWithoutSupport ? 'warn' : undefined} onClick={onOpenCouncil}>
        <span className="stat-icon"><Users size={18} aria-hidden="true" /></span>
        <span className="stat-value">{councilWithoutSupport}</span><span className="stat-label">Sinalizados no conselho sem apoio</span>
      </button>
    </div>
    {mode === 'local' && <p className="notice">Os indicadores contam só os registros feitos no app. Os documentos antigos continuam na ficha de cada estudante, em Documentos.</p>}

    <div className="home-grid">
      <FollowUpList dataset={dataset} role={role} today={today} currentUserName={currentUserName} bucket={bucket} onBucket={setBucket}
        onOpenStudent={onOpenStudent} onResolve={onResolve} canResolve={canResolve} />
      <div className="home-side">
        <section className="card" aria-labelledby="home-classes">
          <div className="card-head"><div><h2 id="home-classes">Turmas</h2><p>Estudantes com conversa de mentoria nos últimos {target} dias.</p></div></div>
          <ul className="class-list">
            {dataset.classes.map(c => {
              const students = active.filter(s => s.classCode === c.code);
              const sum = summarizeCoverage(students, coverage);
              return <li key={c.code}><button type="button" onClick={() => onOpenClass(c.code)}>
                <span className="class-list-name"><strong>{classLabel(c.code)}</strong><small>{students.length} {students.length === 1 ? 'estudante' : 'estudantes'}{c.code === 'SEM_TURMA' ? '' : ' · ' + c.programStage}</small></span>
                <span className="meter" aria-hidden="true"><span style={{ width: sum.pct + '%' }} /></span>
                <span className="class-list-pct">{sum.total ? sum.pct + '%' : '—'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button></li>;
            })}
          </ul>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => onOpenClass('ALL')}>Ver todos os estudantes</button>
        </section>
        <section className="card" aria-labelledby="home-contact">
          <div className="card-head"><div><h2 id="home-contact">Precisam de conversa</h2><p>Mais tempo sem conversa registrada com mentor.</p></div></div>
          {!needing.length ? <p className="muted-block">Todos tiveram conversa recente.</p> : <ul className="item-list compact">
            {needing.slice(0, 6).map(({ s, c }) => <li key={s.id}><button type="button" className="person-row" onClick={() => onOpenStudent(s)}>
              <span><strong>{s.fullName}</strong><small>{classLabel(s.classCode)}</small></span>
              <span className="contact-late-text">{relativeDays(c.contacts.mentor_chat.days)}</span>
            </button></li>)}
          </ul>}
          {needing.length > 6 && <button type="button" className="btn btn-secondary btn-block" onClick={() => onOpenClass('ALL', 'no-contact')}>Ver todos ({needing.length})</button>}
        </section>
      </div>
    </div>
  </section>;
}
