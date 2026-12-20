import { useMemo, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import type { HubDataset, Student } from '../types/pedagogical';
import { classLabel, foldText, initials } from '../lib/text';
import { EmptyState, PageHelp } from './ui';

export function StudentPicker({ dataset, recent, onOpen, onRegister }: {
  dataset: HubDataset; recent: Student[]; onOpen: (student: Student) => void;
  /** Present when this profile may register students. */
  onRegister?: () => void;
}) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = foldText(query.trim());
    const map = new Map<string, Student[]>();
    for (const s of [...dataset.students].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'))) {
      if (q && !foldText(`${s.fullName} ${s.raCode} ${s.institutionalEmail} ${s.classCode}`).includes(q)) continue;
      map.set(s.classCode, [...(map.get(s.classCode) ?? []), s]);
    }
    return [...map].sort((a, b) => a[0].localeCompare(b[0]));
  }, [dataset.students, query]);
  const total = groups.reduce((sum, [, list]) => sum + list.length, 0);
  const person = (s: Student) => <li key={s.id}><button type="button" className="person-row" onClick={() => onOpen(s)}>
    <span className="avatar" aria-hidden="true">{initials(s.fullName)}</span>
    <span className="min-w-0"><strong>{s.fullName}</strong><small>{classLabel(s.classCode)}{s.raCode ? ' · RA ' + s.raCode : ''}{s.status === 'transferido' ? ' · Transferido' : ''}</small></span>
  </button></li>;

  return <section className="page" aria-labelledby="picker-title">
    <header className="page-head">
      <div className="min-w-0">
        <p className="page-kicker">Estudante</p>
        <h1 id="picker-title">Abrir a ficha de um estudante</h1>
        <p className="page-description">A ficha reúne linha do tempo, projetos, apoios, documentos e registros detalhados.</p>
        <PageHelp screen="student" />
      </div>
      {onRegister && <div className="page-actions"><button type="button" className="btn btn-secondary" onClick={onRegister}><UserPlus size={16} aria-hidden="true" /> Cadastrar estudante</button></div>}
    </header>
    <section className="card">
      <label className="field" htmlFor="picker-search"><span>Buscar estudante</span>
        <span className="input-icon input-lg"><Search size={18} aria-hidden="true" />
          <input id="picker-search" type="search" autoFocus value={query} placeholder="Nome, e-mail, RA ou turma" onChange={e => setQuery(e.target.value)} /></span>
      </label>
      <p className="list-count" role="status">{total} {total === 1 ? 'estudante' : 'estudantes'}</p>
      {!query && recent.length > 0 && <section aria-labelledby="picker-recent"><h2 id="picker-recent" className="section-title">Abertos recentemente</h2>
        <ul className="item-list">{recent.map(person)}</ul></section>}
      {!total ? <EmptyState title="Nenhum estudante encontrado">Confira a grafia ou busque pelo e-mail.
        {onRegister && <> Se for um estudante novo, <button type="button" className="link-btn" onClick={onRegister}>cadastre aqui</button>.</>}</EmptyState> :
        groups.map(([code, list]) => <section key={code} aria-labelledby={'picker-' + code}>
          <h2 id={'picker-' + code} className="section-title">{classLabel(code)} <span className="count">{list.length}</span></h2>
          <ul className="item-list">{list.map(person)}</ul>
        </section>)}
    </section>
  </section>;
}
