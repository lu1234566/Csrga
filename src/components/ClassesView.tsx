import { useMemo, useState } from 'react';
import { PenLine, Search, UserPlus } from 'lucide-react';
import type { ClassCode, HubDataset, MilestoneStatus, StaffRole, Student, TeamMember } from '../types/pedagogical';
import { canViewPeiFlag, MILESTONE_STATUS_LABELS } from '../lib/pedagogicalLogic';
import { CONTACT_LABELS, CONTACT_TARGETS, dueText, needsContact, summarizeCoverage, type StudentCoverage } from '../lib/coverage';
import { classLabel, foldText } from '../lib/text';
import { ContactCell, EmptyState, PageHelp, Tabs } from './ui';
import { ProjectsBoard } from './ProjectsBoard';
import type React from 'react';

export type ClassFocus = 'all' | 'no-contact' | 'late' | 'project' | 'support' | 'pei' | 'dietary';
type Sort = 'name' | 'contact' | 'due';
type Props = {
  dataset: HubDataset; classFilter: ClassCode | 'ALL'; onClassFilterChange: (code: ClassCode | 'ALL') => void;
  role: StaffRole; today: string; coverage: Map<string, StudentCoverage>; target: number; onTargetChange: (days: number) => void;
  focus: ClassFocus; onFocusChange: (focus: ClassFocus) => void; canRecord: boolean; canRegister: boolean;
  sourceMode?: 'local';
  onOpenStudent: (student: Student) => void; onRecord: (student: Student) => void; onRegister: () => void;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  /** Cross-student detailed records for the class (local and demo modes only). */
  records?: React.ReactNode;
  tab: ClassTab; onTabChange: (tab: ClassTab) => void;
  /** Pessoa identificada: as turmas dela aparecem primeiro no seletor. */
  me?: TeamMember;
};
export type ClassTab = 'grid' | 'projects' | 'records';

export function ClassesView(props: Props) {
  const { tab: requested, onTabChange: setTab, records, dataset, classFilter, onClassFilterChange, role, today, coverage, target, onTargetChange, focus, onFocusChange, canRecord, canRegister, onOpenStudent, onRecord, onRegister } = props;
  const tab: ClassTab = requested === 'records' && !records ? 'grid' : requested;
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const info = dataset.classes.find(c => c.code === classFilter);
  const inClass = useMemo(() => dataset.students.filter(s => classFilter === 'ALL' || s.classCode === classFilter), [dataset.students, classFilter]);
  const milestones = useMemo(() => {
    const map = new Map<string, HubDataset['milestones']>();
    for (const m of dataset.milestones) map.set(m.studentId, [...(map.get(m.studentId) ?? []), m]);
    return map;
  }, [dataset.milestones]);
  const supports = useMemo(() => {
    const map = new Map<string, HubDataset['supportPlans']>();
    for (const p of dataset.supportPlans) map.set(p.studentId, [...(map.get(p.studentId) ?? []), p]);
    return map;
  }, [dataset.supportPlans]);
  const showPei = canViewPeiFlag(role);
  const focusOptions: { id: ClassFocus; label: string; hidden?: boolean }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'no-contact', label: 'Sem conversa recente' },
    { id: 'late', label: 'Prazo vencido' },
    { id: 'project', label: 'Projeto pede ação' },
    { id: 'support', label: 'Apoio sem adesão' },
    { id: 'pei', label: 'Com PEI', hidden: !showPei },
    { id: 'dietary', label: 'Restrição alimentar' },
  ];
  const focusTest = (id: ClassFocus, s: Student) => {
    const c = coverage.get(s.id);
    switch (id) {
      case 'no-contact': return Boolean(c && needsContact(c.contacts.mentor_chat));
      case 'late': return Boolean(c?.overdueFollowUps);
      case 'project': return (milestones.get(s.id) ?? []).some(m => m.stageStatus === 'nao_iniciado' || m.stageStatus === 'atencao');
      case 'support': return (supports.get(s.id) ?? []).some(p => p.status === 'nao_frequenta');
      case 'pei': return showPei && s.hasPei;
      case 'dietary': return s.hasDietaryAlert;
      default: return true;
    }
  };
  const q = foldText(query);
  const rows = inClass.filter(s => focusTest(focus, s) && (!q || foldText([s.fullName, s.raCode, s.classCode, ...s.areasOfInterest, ...s.clubs, ...s.olympiads].join(' ')).includes(q)))
    .sort((a, b) => {
      if (sort === 'contact') return (coverage.get(b.id)?.contacts.mentor_chat.days ?? 1e6) - (coverage.get(a.id)?.contacts.mentor_chat.days ?? 1e6) || a.fullName.localeCompare(b.fullName, 'pt-BR');
      if (sort === 'due') return (coverage.get(a.id)?.next?.followUpDate || '9999').localeCompare(coverage.get(b.id)?.next?.followUpDate || '9999') || a.fullName.localeCompare(b.fullName, 'pt-BR');
      return a.fullName.localeCompare(b.fullName, 'pt-BR');
    });
  const summary = summarizeCoverage(inClass.filter(s => s.status === 'ativo'), coverage);
  const showCollege = inClass.some(s => s.programStage === 'DP');

  return <section className="page" aria-labelledby="classes-title">
    <header className="page-head">
      <div className="min-w-0">
        <p className="page-kicker">Turmas</p>
        <h1 id="classes-title">{classFilter === 'ALL' ? 'Todas as turmas' : 'Turma ' + classLabel(classFilter)}</h1>
        <p className="page-description">{inClass.length} {inClass.length === 1 ? 'estudante' : 'estudantes'}
          {info && info.code !== 'SEM_TURMA' ? ` · ${info.programStage}` : ''}{info?.leadMentor ? ` · mentoria: ${info.leadMentor}` : ''}
          {summary.total ? ` · ${summary.pct}% com conversa nos últimos ${target} dias` : ''}</p>
        <PageHelp screen="classes" />
      </div>
      <div className="page-actions">
        <label className="inline-field">Turma
          <select id="class-select" value={classFilter} onChange={e => onClassFilterChange(e.target.value as ClassCode | 'ALL')}>
            <option value="ALL">Todas as turmas</option>
            {props.me?.classCodes.length ? <>
              <optgroup label="Suas turmas">{dataset.classes.filter(c => props.me!.classCodes.includes(c.code)).map(c => <option key={c.code} value={c.code}>{classLabel(c.code)}</option>)}</optgroup>
              <optgroup label="Outras turmas">{dataset.classes.filter(c => !props.me!.classCodes.includes(c.code)).map(c => <option key={c.code} value={c.code}>{classLabel(c.code)}</option>)}</optgroup>
            </> : dataset.classes.map(c => <option key={c.code} value={c.code}>{classLabel(c.code)}</option>)}
          </select>
        </label>
        {canRegister && <button type="button" className="btn btn-secondary" onClick={onRegister}><UserPlus size={16} aria-hidden="true" /> Cadastrar estudante</button>}
      </div>
    </header>

    <Tabs label="Visões da turma" idPrefix="classes" value={tab} onChange={setTab}
      items={[{ id: 'grid', label: 'Acompanhamento' }, { id: 'projects', label: 'Projetos IB' }, { id: 'records', label: 'Registros detalhados', hidden: !records }]} />

    <div id="classes-panel" role="tabpanel" aria-labelledby={'classes-tab-' + tab} className="stack">
      {tab === 'records' ? records : tab === 'projects' ? <ProjectsBoard dataset={dataset} classFilter={classFilter} role={role} today={today}
        onUpdateMilestoneStatus={props.onUpdateMilestoneStatus} onOpenStudent={onOpenStudent} /> : <>
        <div className="toolbar">
          <label className="toolbar-field toolbar-grow">Buscar na turma
            <span className="input-icon"><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome, RA, interesse, clube ou olimpíada" /></span>
          </label>
          <label className="toolbar-field">Ordenar por
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="name">Nome</option><option value="contact">Mais tempo sem conversa</option><option value="due">Próximo prazo</option>
            </select>
          </label>
          <label className="toolbar-field">Meta de conversa
            <select value={target} onChange={e => onTargetChange(Number(e.target.value))}>
              {CONTACT_TARGETS.map(days => <option key={days} value={days}>A cada {days} dias</option>)}
            </select>
          </label>
        </div>
        <div className="segmented segmented-wrap" role="group" aria-label="Filtrar estudantes">
          {focusOptions.filter(o => !o.hidden).map(o => <button key={o.id} type="button" aria-pressed={focus === o.id} onClick={() => onFocusChange(o.id)}>
            {o.label}{o.id !== 'all' && <span>{inClass.filter(s => focusTest(o.id, s)).length}</span>}</button>)}
        </div>
        {props.sourceMode === 'local' && <p className="notice">Datas de contato vêm só dos registros feitos no app. Os documentos e textos originais das planilhas ficam na ficha.</p>}
        <p className="list-count" role="status" aria-live="polite">{rows.length} de {inClass.length} estudantes</p>
        {!rows.length ? <EmptyState title="Nenhum estudante com estes filtros.">
          <button type="button" className="btn btn-secondary" onClick={() => { setQuery(''); onFocusChange('all'); }}>Limpar filtros</button></EmptyState> :
          <div className="grid-wrap">
            <table className="grid-table">
              <caption className="sr-only">Acompanhamento dos estudantes</caption>
              <thead><tr>
                <th scope="col">Estudante</th>
                <th scope="col">{CONTACT_LABELS.mentor_chat}</th>
                <th scope="col">{CONTACT_LABELS.family_meeting}</th>
                {showCollege && <th scope="col">{CONTACT_LABELS.college_meeting}</th>}
                <th scope="col">Próximo passo</th>
                <th scope="col">Projeto</th>
                <th scope="col">Sinais</th>
                {canRecord && <th scope="col"><span className="sr-only">Ações</span></th>}
              </tr></thead>
              <tbody>
                {rows.map(s => {
                  const c = coverage.get(s.id)!;
                  const project = (milestones.get(s.id) ?? [])[0];
                  const supportIssue = (supports.get(s.id) ?? []).some(p => p.status === 'nao_frequenta');
                  const signals = [showPei && s.hasPei && 'PEI', s.hasDietaryAlert && 'Alimentar', s.councilAlert && 'Conselho', supportIssue && 'Apoio'].filter(Boolean) as string[];
                  const late = Boolean(c.next?.followUpDate && c.next.followUpDate < today);
                  return <tr key={s.id}>
                    <th scope="row" data-label="Estudante"><button type="button" className="item-title" onClick={() => onOpenStudent(s)}>{s.fullName}</button>
                      <small>{classFilter === 'ALL' ? classLabel(s.classCode) + ' · ' : ''}{s.programStage}{s.status !== 'ativo' ? ' · transferido' : ''}</small></th>
                    <td data-label={CONTACT_LABELS.mentor_chat}><ContactCell info={c.contacts.mentor_chat} today={today} label={CONTACT_LABELS.mentor_chat} /></td>
                    <td data-label={CONTACT_LABELS.family_meeting}><ContactCell info={c.contacts.family_meeting} today={today} label={CONTACT_LABELS.family_meeting} /></td>
                    {showCollege && <td data-label={CONTACT_LABELS.college_meeting}><ContactCell info={c.contacts.college_meeting} today={today} label={CONTACT_LABELS.college_meeting} /></td>}
                    <td data-label="Próximo passo" className="cell-next">{c.next ? <>
                      <span className={'due ' + (late ? 'due-late' : '')}>{dueText(c.next.followUpDate, today)}{c.openFollowUps > 1 ? ` · +${c.openFollowUps - 1}` : ''}</span>
                      <span className="cell-clamp">{c.next.actionItems || c.next.summary}</span></> : <span className="muted">—</span>}</td>
                    <td data-label="Projeto">{project ? <span className={'status-pill status-' + project.stageStatus}>{MILESTONE_STATUS_LABELS[project.stageStatus]}</span> : <span className="muted">—</span>}</td>
                    <td data-label="Sinais">{signals.length ? <span className="chips">{signals.map(x => <span key={x} className="chip chip-static">{x}</span>)}</span> : <span className="muted">—</span>}</td>
                    {canRecord && <td className="cell-actions"><button type="button" className="btn btn-ghost btn-sm" aria-label={'Registrar atendimento para ' + s.fullName} onClick={() => onRecord(s)}>
                      <PenLine size={14} aria-hidden="true" /> Registrar</button></td>}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>}
      </>}
    </div>
  </section>;
}
