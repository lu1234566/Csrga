import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, CalendarDays, Clock3, List, Plus, Search } from 'lucide-react';
import { TIMELINE_CATEGORY_LABELS } from '../lib/pedagogicalLogic';
import { getTodayIso } from '../lib/schoolDate';
import { notebookRecords } from '../lib/followUps';
import { MyFollowUps } from './MyFollowUps';
import type { HubDataset, StaffRole, Student } from '../types/pedagogical';

type Props = {
  dataset: HubDataset;
  role: StaffRole;
  mode: 'demo' | 'local' | 'institutional';
  onDirectory: () => void;
  onOpenStudent: (student: Student, newRecord?: boolean) => void;
};
const dateFmt = new Intl.DateTimeFormat('pt-BR', {day:'2-digit',month:'short',timeZone:'UTC'});
const PAGE_SIZE = 5;
const bannerFmt = new Intl.DateTimeFormat('pt-BR', {weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const fold = (t:string) => t.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();
function shortDate(iso:string) {
  const d = new Date(iso.slice(0,10) + 'T12:00:00Z');
  return Number.isFinite(d.getTime()) ? dateFmt.format(d).replace('.','') : 'Sem data';
}

export function OrientationNotebook({dataset,role,mode,onDirectory,onOpenStudent}:Props) {
  const [panel,setPanel] = useState<'caderno'|'pendencias'>('caderno');
  const [query,setQuery] = useState('');
  const [onlyDue,setOnlyDue] = useState(false);
  const [picked,setPicked] = useState<string|null>(null);
  const [limit,setLimit] = useState(PAGE_SIZE);
  const detailRef = useRef<HTMLElement>(null);
  const queueRef = useRef<HTMLElement>(null);
  const today = getTodayIso();
  const records = useMemo(() => notebookRecords(dataset,role),[dataset,role]);
  const students = useMemo(() => new Map(dataset.students.map(s => [s.id,s])),[dataset.students]);
  const ordered = useMemo(() => records.filter(r => r.followUpStatus !== 'resolvido' && (r.followUpDate || (r.actionItems??'').trim()))
    .sort((a,b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999') || b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id)),[records]);
  const dueCount = new Set(ordered.filter(r=>r.followUpDate && r.followUpDate<=today).map(r=>r.studentId)).size;
  const filtered=ordered.filter(r=>(!onlyDue || (r.followUpDate && r.followUpDate<=today))
    && (!query.trim() || fold(students.get(r.studentId)?.fullName??'').includes(fold(query)) || fold(students.get(r.studentId)?.classCode??'').includes(fold(query))));
  const unique = new Map<string,typeof ordered[number]>();
  for (const record of filtered) if(!unique.has(record.studentId)) unique.set(record.studentId,record);
  const queue=[...unique.values()];
  const selected=queue.find(r=>r.id===picked)??queue[0];
  const student=selected ? students.get(selected.studentId) : undefined;
  const recent=student ? records.filter(r=>r.studentId===student.id).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)).slice(0,3) : [];
  const stateLabel = (date:string) => !date?'Sem prazo': date<today?'Prazo vencido': date===today?'Para hoje':'Agendado';
  function focusMobile(target: HTMLElement|null) {
    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => target?.focus());
  }

  return <section className="notebook no-print" aria-label="Caderno de orientação">
    <header className="notebook-heading">
      <div>
        <p className="notebook-kicker"><BookOpen aria-hidden="true" size={15}/> Caderno de orientação</p>
        <h1>Quem precisa de<br className="notebook-break"/> acompanhamento hoje?</h1>
        <p className="notebook-intro">O que ficou combinado, quem acompanha e qual é o próximo passo.</p>
      </div>
      <div className="notebook-heading-meta">
        <span className="notebook-date"><CalendarDays size={15} aria-hidden="true"/>{bannerFmt.format(new Date(today+'T12:00:00Z'))}</span>
        <span className="notebook-mode">{mode==='demo'?'Demonstração · dados fictícios':mode==='local'?'Cofre local · sem sincronização':'Sessão institucional'}</span>
        <button type="button" className="notebook-secondary" onClick={onDirectory}><List size={16} aria-hidden="true"/>Ver todas as turmas</button>
      </div>
    </header>
    {mode!=='institutional'&&<div className="notebook-switch" aria-label="Visões de acompanhamento">
      <button type="button" className="notebook-secondary" aria-pressed={panel==='caderno'} onClick={()=>setPanel('caderno')}>Caderno por estudante</button>
      <button type="button" className="notebook-secondary" aria-pressed={panel==='pendencias'} onClick={()=>setPanel('pendencias')}>Meu acompanhamento</button>
    </div>}
    {mode!=='institutional'&&panel==='pendencias' ? <MyFollowUps dataset={dataset} role={role} onOpenStudent={onOpenStudent}/> :
    <div className="notebook-book">
      <section ref={queueRef} tabIndex={-1} className="notebook-queue" aria-labelledby="notebook-queue-title">
        <div className="notebook-section-head"><h2 id="notebook-queue-title">Fila de acompanhamento</h2><span>{queue.length} {queue.length===1?'estudante':'estudantes'}</span></div>
        <div className="notebook-filters" aria-label="Filtrar acompanhamentos">
          <button aria-pressed={!onlyDue} onClick={()=>{setOnlyDue(false);setLimit(PAGE_SIZE);}}>Em aberto</button>
          <button aria-pressed={onlyDue} onClick={()=>{setOnlyDue(true);setLimit(PAGE_SIZE);}}>Pedem atenção {dueCount > 0 && <span>{dueCount}</span>}</button>
        </div>
        <label className="notebook-search"><Search size={16} aria-hidden="true"/><input aria-label="Buscar estudante ou turma na fila" placeholder="Buscar estudante ou turma" value={query} onChange={e=>{setQuery(e.target.value);setLimit(PAGE_SIZE);}}/></label>
        {queue.length===0 && <p className="notebook-empty">{query.trim()?'Não encontrei acompanhamentos para essa busca.':onlyDue?'Nenhum prazo para hoje ou vencido.':'Nenhum acompanhamento em aberto. Você pode consultar a lista de turmas.'}</p>}
        <ul className="notebook-list">{queue.slice(0,limit).map(record=>{
          const person=students.get(record.studentId)!;
          const active=record.id===selected?.id;
          return <li key={record.id}><button type="button" className={'notebook-row'+(active?' notebook-row-selected':'')} aria-current={active ? 'true':undefined}
            onClick={()=>{setPicked(record.id);focusMobile(detailRef.current);}}>
            <span className="notebook-initials" aria-hidden="true">{person.fullName.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('')}</span>
            <span className="notebook-row-text"><strong>{person.fullName}</strong><span>{person.classCode==='SEM_TURMA'?'Sem turma':person.classCode} · {TIMELINE_CATEGORY_LABELS[record.category]}</span><span className="notebook-row-action">{(record.actionItems??'').trim()||record.summary}</span></span>
            <span className={'notebook-row-date'+(record.followUpDate&&record.followUpDate<=today?' notebook-urgent':'')}>{record.followUpDate?shortDate(record.followUpDate):'Sem prazo'} <ArrowRight size={14} aria-hidden="true"/></span>
          </button></li>;
        })}</ul>
        {limit<queue.length && <button type="button" className="notebook-secondary notebook-more" onClick={()=>setLimit(x=>x+PAGE_SIZE)}>Mostrar mais <ArrowDown size={14} aria-hidden="true"/></button>}
      </section>
      <section ref={detailRef} tabIndex={-1} className="notebook-detail" aria-labelledby="notebook-detail-title">
        {selected && student ? <>
          <button type="button" className="notebook-secondary notebook-back" onClick={()=>focusMobile(queueRef.current)}><ArrowLeft size={14} aria-hidden="true"/> Voltar à fila</button>
          <p className="notebook-kicker">{student.classCode==='SEM_TURMA'?'Sem turma':student.classCode} <span aria-hidden="true">·</span> {student.programStage}</p>
          <h2 id="notebook-detail-title">{student.fullName}</h2>
          <div className="notebook-actions">
            <button type="button" className="notebook-primary" onClick={()=>onOpenStudent(student,true)}><Plus size={16} aria-hidden="true"/>Registrar</button>
            <button type="button" className="notebook-secondary" onClick={()=>onOpenStudent(student)}>Abrir Ficha 360° <ArrowRight size={15} aria-hidden="true"/></button>
          </div>
          <div className="notebook-next">
            <div className="notebook-next-head"><p className="notebook-kicker">Próximo passo</p>
              <span className={selected.followUpDate&&selected.followUpDate<=today?'notebook-urgent':''}><Clock3 size={14} aria-hidden="true"/>{stateLabel(selected.followUpDate)}{selected.followUpDate?' · '+shortDate(selected.followUpDate):''}</span>
            </div>
            <p>{(selected.actionItems??'').trim() || selected.summary}</p>
            <small>{selected.followUpOwner ? 'Responsável: '+selected.followUpOwner : 'Registrado por '+(selected.authorName || 'Equipe escolar')}</small>
          </div>
          <div className="notebook-section-head notebook-timeline-head"><h3>Linha do tempo</h3><span>Registros recentes</span></div>
          <ol className="notebook-timeline">{recent.map(event=><li key={event.id}>
            <p><time dateTime={event.occurredAt.slice(0,10)}>{shortDate(event.occurredAt)}</time> <span aria-hidden="true">·</span> {TIMELINE_CATEGORY_LABELS[event.category]}</p>
            <span>{event.summary}</span>
          </li>)}</ol>
        </>:<div className="notebook-no-selection"><BookOpen size={25} aria-hidden="true"/><h2 id="notebook-detail-title">Nenhum acompanhamento selecionado</h2><p>Ajuste os filtros ou abra a lista de turmas para encontrar uma ficha.</p></div>}
      </section>
    </div>}
  </section>;
}
