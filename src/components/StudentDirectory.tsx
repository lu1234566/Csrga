import { useMemo, useState } from 'react';
import { FileSpreadsheet, Pencil, Search, UserPlus } from 'lucide-react';
import type { ClassCode, Student } from '../types/pedagogical';
import { classLabel, foldText } from '../lib/text';
import { EmptyState } from './ui';
import type { RegistrationTab } from './StudentRegistration';

type StatusFilter = 'all' | 'ativo' | 'transferido';

/** The coordination's list of every student in the open base, with the ways in to add, edit or open one. */
export function StudentDirectory({ students, onAdd, onEdit, onOpen }: {
  students: Student[];
  onAdd: (tab: RegistrationTab) => void;
  onEdit: (student: Student) => void;
  onOpen: (student: Student) => void;
}) {
  const [query, setQuery] = useState('');
  const [classCode, setClassCode] = useState<ClassCode | 'ALL'>('ALL');
  const [status, setStatus] = useState<StatusFilter>('all');
  const classes = useMemo(() => [...new Set(students.map(s => s.classCode))].sort(), [students]);
  const active = students.filter(s => s.status === 'ativo').length;
  const rows = useMemo(() => {
    const q = foldText(query.trim());
    return students
      .filter(s => (classCode === 'ALL' || s.classCode === classCode) && (status === 'all' || s.status === status)
        && (!q || foldText(`${s.fullName} ${s.raCode} ${s.institutionalEmail}`).includes(q)))
      .sort((a, b) => a.classCode.localeCompare(b.classCode) || a.fullName.localeCompare(b.fullName, 'pt-BR'));
  }, [students, query, classCode, status]);

  return <section className="card" aria-labelledby="directory-title">
    <div className="card-head">
      <div><h2 id="directory-title">Estudantes</h2>
        <p>{students.length} na base aberta · {active} ativos · {students.length - active} transferidos</p></div>
      <div className="page-actions">
        <button type="button" className="btn btn-primary" onClick={() => onAdd('manual')}><UserPlus size={16} aria-hidden="true" /> Cadastrar estudante</button>
        <button type="button" className="btn btn-secondary" onClick={() => onAdd('batch')}><FileSpreadsheet size={16} aria-hidden="true" /> Importar planilha</button>
      </div>
    </div>
    <div className="toolbar">
      <label className="toolbar-field toolbar-grow">Buscar estudante
        <span className="input-icon"><Search size={16} aria-hidden="true" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome, e-mail ou RA" /></span>
      </label>
      <label className="toolbar-field">Turma
        <select value={classCode} onChange={e => setClassCode(e.target.value as ClassCode | 'ALL')}>
          <option value="ALL">Todas as turmas</option>
          {classes.map(code => <option key={code} value={code}>{classLabel(code)}</option>)}
        </select>
      </label>
      <label className="toolbar-field">Situação
        <select value={status} onChange={e => setStatus(e.target.value as StatusFilter)}>
          <option value="all">Todas</option><option value="ativo">Ativos</option><option value="transferido">Transferidos</option>
        </select>
      </label>
    </div>
    <p className="list-count" role="status">{rows.length} {rows.length === 1 ? 'estudante' : 'estudantes'}</p>
    {rows.length ? <div className="grid-wrap"><table className="grid-table">
      <caption className="sr-only">Estudantes cadastrados</caption>
      <thead><tr><th scope="col">Nome</th><th scope="col">Turma</th><th scope="col">Ano</th><th scope="col">RA</th><th scope="col">Situação</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
      <tbody>{rows.map(s => <tr key={s.id}>
        <th scope="row">{s.fullName}{s.institutionalEmail && <small>{s.institutionalEmail}</small>}</th>
        <td data-label="Turma">{classLabel(s.classCode)} · {s.programStage}</td>
        <td data-label="Ano">{s.academicYear}</td>
        <td data-label="RA">{s.raCode || <span className="muted">—</span>}</td>
        <td data-label="Situação">{s.status === 'ativo' ? 'Ativo' : <span className="status-pill">Transferido</span>}</td>
        <td className="cell-actions"><div className="row-actions">
          <button type="button" className="btn btn-secondary btn-sm" aria-label={'Editar cadastro de ' + s.fullName} onClick={() => onEdit(s)}><Pencil size={14} aria-hidden="true" /> Editar</button>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={'Abrir ficha de ' + s.fullName} onClick={() => onOpen(s)}>Abrir ficha</button>
        </div></td>
      </tr>)}</tbody>
    </table></div> : <EmptyState title="Nenhum estudante encontrado">{students.length ? 'Confira a busca e os filtros.' : 'Cadastre o primeiro estudante ou importe a planilha.'}</EmptyState>}
  </section>;
}
