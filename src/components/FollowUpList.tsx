import { useMemo, useState } from 'react';
import { CheckCircle2, Hand, Search } from 'lucide-react';
import {
  ALL_DATES, ALL_OWNERS, NO_OWNER, countFollowUps, dueLabels, filterFollowUpRows,
  makeFollowUpRows, type DueBucket, type FollowUpRow,
} from '../lib/followUps';
import { TIMELINE_CATEGORY_LABELS } from '../lib/pedagogicalLogic';
import { dueText, shortDate } from '../lib/coverage';
import { classLabel } from '../lib/text';
import type { HubDataset, StaffRole, Student, TimelineRecord } from '../types/pedagogical';

type Props = {
  dataset: HubDataset; role: StaffRole; today: string; currentUserName?: string;
  bucket: DueBucket | typeof ALL_DATES; onBucket: (bucket: DueBucket | typeof ALL_DATES) => void;
  onOpenStudent: (student: Student) => void;
  onResolve?: (record: TimelineRecord) => void;
  canResolve: (record: TimelineRecord) => boolean;
  /** Linhas já filtradas (ex.: "Meu trabalho"). Sem elas, mostra tudo o que o perfil pode ver. */
  rows?: FollowUpRow[]; title?: string; description?: string;
  onAssign?: (record: TimelineRecord) => void; canAssign?: (record: TimelineRecord) => boolean;
};
const buckets: DueBucket[] = ['late', 'today', 'week', 'later', 'undated'];
const PAGE = 10;

export function FollowUpList({ dataset, role, today, currentUserName, bucket, onBucket, onOpenStudent, onResolve, canResolve, rows: given, title = 'Próximos passos',
  description = 'O que ficou combinado, com responsável e prazo.', onAssign, canAssign }: Props) {
  const rows = useMemo(() => given ?? makeFollowUpRows(dataset, role), [given, dataset, role]);
  const owners = [...new Map(rows.filter(r => r.owner).map(r => [r.ownerId, r.owner]))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const mine = owners.find(([, name]) => currentUserName && name.toLocaleLowerCase('pt-BR') === currentUserName.toLocaleLowerCase('pt-BR'));
  const [owner, setOwner] = useState(ALL_OWNERS);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const selected = filterFollowUpRows(rows, owners.some(([id]) => id === owner) || owner === NO_OWNER ? owner : ALL_OWNERS, query);
  const counts = countFollowUps(selected);
  const visible = bucket === ALL_DATES ? selected : selected.filter(r => r.bucket === bucket);
  const unassigned = rows.filter(r => r.ownerId === NO_OWNER).length;
  const reset = () => setLimit(PAGE);

  return <section className="card follow-up-card" aria-labelledby="follow-title">
    <div className="card-head">
      <div><h2 id="follow-title">{title}</h2><p>{description}</p></div>
      {mine && owner !== mine[0] && <button type="button" className="btn btn-ghost" onClick={() => { setOwner(mine[0]); reset(); }}>Só os meus</button>}
    </div>
    <div className="toolbar">
      <label className="toolbar-field">Responsável
        <select value={owner} onChange={e => { setOwner(e.target.value); reset(); }}>
          <option value={ALL_OWNERS}>Todos</option>
          <option value={NO_OWNER}>Sem responsável ({unassigned})</option>
          {owners.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="toolbar-field toolbar-grow">Buscar estudante ou turma
        <span className="input-icon"><Search size={16} aria-hidden="true" /><input type="search" value={query} placeholder="Nome ou turma" onChange={e => { setQuery(e.target.value); reset(); }} /></span>
      </label>
    </div>
    <div className="segmented" role="group" aria-label="Filtrar por prazo">
      <button type="button" aria-pressed={bucket === ALL_DATES} onClick={() => { onBucket(ALL_DATES); reset(); }}>Todos <span>{selected.length}</span></button>
      {buckets.map(key => <button type="button" key={key} aria-pressed={bucket === key} data-urgent={key === 'late' && counts[key] > 0 ? 'true' : undefined}
        onClick={() => { onBucket(key); reset(); }}>{dueLabels[key]} <span>{counts[key]}</span></button>)}
    </div>
    <p className="list-count" role="status" aria-live="polite">{visible.length} {visible.length === 1 ? 'próximo passo' : 'próximos passos'}</p>
    {!visible.length ? <p className="muted-block">Nada pendente com estes filtros.</p> :
      <ul className="item-list">
        {visible.slice(0, limit).map(r => <li key={r.record.id} className="follow-item">
          <div className="follow-item-main">
            <p className="item-meta">{classLabel(r.student.classCode)} · {TIMELINE_CATEGORY_LABELS[r.record.category]}</p>
            <button type="button" className="item-title" aria-label={'Abrir ficha de ' + r.student.fullName} onClick={() => onOpenStudent(r.student)}>{r.student.fullName}</button>
            <p className="item-text">{r.record.actionItems?.trim() || 'Próximo passo não descrito.'}</p>
            <p className="item-meta">{r.owner ? 'Responsável: ' + r.owner : 'Sem responsável'}</p>
          </div>
          <div className="follow-item-side">
            <span className={'due due-' + r.bucket}>{r.bucket === 'late' ? 'Prazo vencido · ' + shortDate(r.due, today) : dueText(r.due, today)}</span>
            {onAssign && r.ownerId === NO_OWNER && canAssign?.(r.record) && <button type="button" className="btn btn-secondary btn-sm"
              aria-label={'Assumir próximo passo de ' + r.student.fullName} onClick={() => onAssign(r.record)}><Hand size={15} aria-hidden="true" /> Assumir</button>}
            {onResolve && canResolve(r.record) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onResolve(r.record)}>
              <CheckCircle2 size={15} aria-hidden="true" /> Concluir</button>}
          </div>
        </li>)}
      </ul>}
    {visible.length > limit && <button className="btn btn-secondary btn-block" type="button" onClick={() => setLimit(x => x + PAGE)}>Mostrar mais ({visible.length - limit})</button>}
  </section>;
}
