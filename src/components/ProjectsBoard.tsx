import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ClassCode, HubDataset, MilestoneStatus, MilestoneType, StaffRole, Student } from '../types/pedagogical';
import { canEditMilestones, MILESTONE_STATUS_LABELS, MILESTONE_TYPE_LABELS } from '../lib/pedagogicalLogic';
import { shortDate } from '../lib/coverage';
import { classLabel, foldText } from '../lib/text';
import { candidatePending, historicalCandidates } from '../lib/historicalReview';

type Props = {
  dataset: HubDataset; classFilter: ClassCode | 'ALL'; role: StaffRole; today: string;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => void;
  onOpenStudent: (student: Student) => void;
};
const COLUMNS: { status: MilestoneStatus; tone: string }[] = [
  { status: 'nao_informado', tone: 'neutral' },
  { status: 'nao_iniciado', tone: 'warn' }, { status: 'tema_definido', tone: 'neutral' }, { status: 'em_andamento', tone: 'info' },
  { status: 'atencao', tone: 'danger' }, { status: 'concluido', tone: 'ok' },
];
const TYPES: { id: MilestoneType | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Todos' }, { id: 'personal_project', label: 'Personal Project' }, { id: 'extended_essay', label: 'Extended Essay' }, { id: 'cas', label: 'CAS' },
  { id: 'general_project', label: 'Complementares' },
];
const PER_COLUMN = 12;

export function ProjectsBoard({ dataset, classFilter, role, today, onUpdateMilestoneStatus, onOpenStudent }: Props) {
  const [type, setType] = useState<MilestoneType | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<MilestoneStatus>>(new Set());
  const students = useMemo(() => new Map(dataset.students.map(s => [s.id, s])), [dataset.students]);
  const items = useMemo(() => {
    const q = foldText(query);
    return dataset.milestones.filter(m => {
      const student = students.get(m.studentId);
      if (!student || (classFilter !== 'ALL' && student.classCode !== classFilter) || (type !== 'ALL' && m.type !== type)) return false;
      return !q || foldText(`${student.fullName} ${m.titleOrTopic} ${m.subjectArea} ${m.supervisorName}`).includes(q);
    }).sort((a, b) => (students.get(a.studentId)?.fullName ?? '').localeCompare(students.get(b.studentId)?.fullName ?? '', 'pt-BR'));
  }, [dataset.milestones, students, classFilter, type, query]);
  const editable = canEditMilestones(role);
  const needAction = items.filter(m => m.stageStatus === 'nao_iniciado' || m.stageStatus === 'atencao').length;
  const [showPending,setShowPending]=useState(false);
  const pending=useMemo(()=>role==='coordenacao'?historicalCandidates(dataset).flatMap(c=>{
    if(c.kind!=='project'||!candidatePending(c)||(classFilter!=='ALL'&&c.student.classCode!==classFilter)||(type!=='ALL'&&type!==c.type))return [];
    return !query||foldText(c.student.fullName+' '+c.value).includes(foldText(query))?[c]:[];
  }):[],[dataset,role,classFilter,type,query]);

  return <section aria-label="Projetos IB" className="stack">
    <div className="toolbar">
      <div className="segmented" role="group" aria-label="Tipo de projeto">
        {TYPES.map(t => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)}>{t.label}</button>)}
      </div>
      <label className="toolbar-field toolbar-grow"><span className="sr-only">Buscar projeto</span>
        <span className="input-icon"><Search size={16} aria-hidden="true" /><input type="search" placeholder="Estudante, tema ou supervisor" value={query} onChange={e => setQuery(e.target.value)} /></span>
      </label>
      <p className="list-count">{items.length} projetos · {needAction} pedem ação</p>
    </div>
    {pending.length>0&&<section className="card stack" aria-label="Projetos da planilha pendentes">
      <div className="card-head"><div><h2>Projetos da planilha · {pending.length} a conferir</h2><p>Já vinculados aos estudantes, sem etapa ou prazo inferido. Abra a ficha e confirme na revisão histórica.</p></div></div>
      <ul className="item-list">{(showPending?pending:pending.slice(0,12)).map(c=><li className="milestone" key={c.id}>
        <div className="min-w-0"><p className="item-text"><strong>{c.student.fullName}</strong> · {MILESTONE_TYPE_LABELS[c.type]}</p><p className="item-text">{c.value}</p></div>
        <button className="btn btn-ghost btn-sm" type="button" onClick={()=>onOpenStudent(c.student)}>Abrir ficha</button>
      </li>)}</ul>
      {pending.length>12&&<button type="button" className="btn btn-ghost btn-sm" onClick={()=>setShowPending(s=>!s)}>{showPending?'Mostrar menos':`Mostrar todos (${pending.length})`}</button>}
    </section>}
    <div className="board" aria-label="Quadro de projetos por etapa">
      {COLUMNS.map(col => {
        const colItems = items.filter(m => m.stageStatus === col.status);
        if (col.status === 'nao_informado' && !colItems.length) return null;
        const shown = expanded.has(col.status) ? colItems : colItems.slice(0, PER_COLUMN);
        return <div key={col.status} className="board-col" data-tone={col.tone} data-testid={`kanban-col-${col.status}`}>
          <h2 className="board-col-head"><span>{MILESTONE_STATUS_LABELS[col.status]}</span><span data-testid={`kanban-count-${col.status}`}>{colItems.length}</span></h2>
          <div className="board-col-body">
            {shown.map(item => {
              const student = students.get(item.studentId)!;
              return <article key={item.id} className="board-card">
                <div className="board-card-top">
                  <button type="button" className="item-title" onClick={() => onOpenStudent(student)}>{student.fullName}</button>
                  <span className="item-meta">{classLabel(student.classCode)}</span>
                </div>
                <p className="item-meta">{MILESTONE_TYPE_LABELS[item.type]}{item.subjectArea ? ' · ' + item.subjectArea : ''}</p>
                <p className="board-card-topic">{item.titleOrTopic || 'Tema não informado'}</p>
                <p className="item-meta">{item.supervisorName || 'Sem supervisor'}{item.nextDeadline ? ' · entrega ' + shortDate(item.nextDeadline, today) : ''}</p>
                {editable && !item.id.startsWith('workspace:') && <label className="board-card-status"><span className="sr-only">Etapa do projeto de {student.fullName}</span>
                  <select value={item.stageStatus} onChange={e => onUpdateMilestoneStatus(item.id, e.target.value as MilestoneStatus)}>
                    {COLUMNS.map(c => <option key={c.status} value={c.status}>{MILESTONE_STATUS_LABELS[c.status]}</option>)}
                  </select></label>}
                {item.id.startsWith('workspace:') && <p className="item-meta">Editável em Registros detalhados, na ficha.</p>}
              </article>;
            })}
            {!colItems.length && <p className="board-empty">Nenhum projeto</p>}
            {colItems.length > PER_COLUMN && <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => setExpanded(prev => {
              const next = new Set(prev); if (next.has(col.status)) next.delete(col.status); else next.add(col.status); return next;
            })}>{expanded.has(col.status) ? 'Mostrar menos' : `Mostrar todos (${colItems.length})`}</button>}
          </div>
        </div>;
      })}
    </div>
  </section>;
}
