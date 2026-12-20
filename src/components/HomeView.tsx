import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarClock, ClipboardCheck, FileText, MessageCircleOff, MessageSquarePlus, Search, Users } from 'lucide-react';
import { ALL_DATES, countFollowUps, makeFollowUpRows, type DueBucket } from '../lib/followUps';
import { needsContact, relativeDays, summarizeCoverage, type StudentCoverage } from '../lib/coverage';
import { classLabel, foldText } from '../lib/text';
import { classSummary, coversStudent, myFollowUps } from '../lib/team';
import type { ClassCode, HubDataset, StaffRole, Student, TeamMember, TimelineRecord } from '../types/pedagogical';
import { FollowUpList } from './FollowUpList';
import { PageHelp } from './ui';

type Props = {
  dataset: HubDataset; role: StaffRole; today: string; mode: 'demo' | 'local' | 'invite' | 'institutional';
  coverage: Map<string, StudentCoverage>; target: number; currentUserName: string; canRecord: boolean;
  /** Pessoa que está usando o computador, se escolheu o próprio nome. */
  me?: TeamMember; hasTeam: boolean; scope: 'mine' | 'all'; onScope: (scope: 'mine' | 'all') => void;
  onChooseWho: () => void; onManageTeam?: () => void;
  onOpenStudent: (student: Student) => void;
  onOpenClass: (code: ClassCode | 'ALL', focus?: 'no-contact') => void;
  onOpenCouncil: () => void;
  onOpenReports: () => void;
  onNewRecord: () => void;
  onResolve: (record: TimelineRecord) => void;
  canResolve: (record: TimelineRecord) => boolean;
  onAssign: (record: TimelineRecord) => void;
  canAssign: (record: TimelineRecord) => boolean;
};
const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const MODE_TEXT = { demo: 'Demonstração com dados fictícios.', local: 'Base real no cofre deste navegador.', invite: 'Base real por convite, só nesta sessão.', institutional: 'Base compartilhada: o que você salva aparece para toda a coordenação.' };

export function HomeView(props: Props) {
  const { dataset, role, today, mode, coverage, target, currentUserName, canRecord, me, hasTeam, scope, onScope, onChooseWho, onManageTeam,
    onOpenStudent, onOpenClass, onOpenCouncil, onOpenReports, onNewRecord, onResolve, canResolve, onAssign, canAssign } = props;
  const [bucket, setBucket] = useState<DueBucket | typeof ALL_DATES>(ALL_DATES);
  const [query, setQuery] = useState('');
  // "Meu trabalho": só o que está com a pessoa ou sem responsável nas turmas dela.
  const focus = scope === 'mine' ? me : undefined;
  const allRows = useMemo(() => makeFollowUpRows(dataset, role), [dataset, role]);
  const rows = useMemo(() => myFollowUps(allRows, focus), [allRows, focus]);
  const counts = countFollowUps(rows);
  const active = useMemo(() => dataset.students.filter(s => s.status === 'ativo' && coversStudent(focus, s)), [dataset.students, focus]);
  const classes = focus?.classCodes.length ? dataset.classes.filter(c => focus.classCodes.includes(c.code)) : dataset.classes;
  const noContactClass: ClassCode | 'ALL' = focus?.classCodes.length === 1 ? focus.classCodes[0] : 'ALL';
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
        <h1 id="home-title">{focus ? 'Seu trabalho hoje' : 'O que precisa de atenção hoje'}</h1>
        <p className="page-description">{focus ? `${focus.name} · ${focus.focus} · ${classSummary(focus)}` : MODE_TEXT[mode]}</p>
        <PageHelp screen="home" />
      </div>
      {me && <div className="page-actions">
        <div className="segmented scope-switch" role="group" aria-label="O que mostrar no Início">
          <button type="button" aria-pressed={scope === 'mine'} onClick={() => onScope('mine')}>Meu trabalho</button>
          <button type="button" aria-pressed={scope === 'all'} onClick={() => onScope('all')}>Toda a coordenação</button>
        </div>
      </div>}
    </header>

    {!me && hasTeam && mode !== 'institutional' && <div className="notice who-notice"><span>Escolha o seu nome para ver primeiro o que está com você.</span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onChooseWho}>Escolher meu nome</button></div>}
    {!hasTeam && onManageTeam && <div className="notice who-notice"><span>Cadastre a equipe para que cada pessoa veja o próprio trabalho no Início.</span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onManageTeam}>Cadastrar a equipe</button></div>}

    <section className="shortcuts" aria-labelledby="home-shortcuts">
      <h2 id="home-shortcuts" className="section-title">O que você quer fazer?</h2>
      <ul>
        {canRecord && <li><button type="button" className="shortcut" onClick={onNewRecord}>
          <span className="shortcut-icon"><MessageSquarePlus size={18} aria-hidden="true" /></span>
          <span className="shortcut-text"><strong>Registrar conversa ou reunião</strong><small>Mentoria, família, college ou observação</small></span></button></li>}
        <li><button type="button" className="shortcut" onClick={() => onOpenClass(noContactClass, 'no-contact')}>
          <span className="shortcut-icon"><MessageCircleOff size={18} aria-hidden="true" /></span>
          <span className="shortcut-text"><strong>Ver quem está sem conversa</strong><small>{summary.late + summary.never} sem conversa há mais de {target} dias</small></span></button></li>
        <li><button type="button" className="shortcut" onClick={onOpenReports}>
          <span className="shortcut-icon"><FileText size={18} aria-hidden="true" /></span>
          <span className="shortcut-text"><strong>Preparar reunião com família</strong><small>Relatório do estudante em PDF</small></span></button></li>
        <li><button type="button" className="shortcut" onClick={onOpenCouncil}>
          <span className="shortcut-icon"><ClipboardCheck size={18} aria-hidden="true" /></span>
          <span className="shortcut-text"><strong>Preparar o conselho</strong><small>Sinalizados, decisões e pauta</small></span></button></li>
      </ul>
    </section>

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
      <button type="button" className="stat" data-tone={summary.late + summary.never ? 'warn' : undefined} onClick={() => onOpenClass(noContactClass, 'no-contact')}>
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
        rows={rows} title={focus ? 'Meus próximos passos' : 'Próximos passos'}
        description={focus ? 'Com você ou sem responsável nas suas turmas.' : undefined}
        onOpenStudent={onOpenStudent} onResolve={onResolve} canResolve={canResolve} onAssign={me ? onAssign : undefined} canAssign={canAssign} />
      <div className="home-side">
        <section className="card" aria-labelledby="home-classes">
          <div className="card-head"><div><h2 id="home-classes">{focus?.classCodes.length ? 'Suas turmas' : 'Turmas'}</h2><p>Estudantes com conversa de mentoria nos últimos {target} dias.</p></div></div>
          <ul className="class-list">
            {classes.map(c => {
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
          {needing.length > 6 && <button type="button" className="btn btn-secondary btn-block" onClick={() => onOpenClass(noContactClass, 'no-contact')}>Ver todos ({needing.length})</button>}
        </section>
      </div>
    </div>
  </section>;
}
