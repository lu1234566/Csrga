import { useMemo, useState } from 'react';
import type { ClassCode, HubDataset, StaffRole } from '../types/pedagogical';
import { canViewAlert } from '../lib/pedagogicalLogic';
import { classLabel, foldText } from '../lib/text';
import { EmptyState } from './ui';

const SEVERITY: Record<string, string> = { critico: 'Crítico', atencao: 'Atenção', informativo: 'Informativo' };

export function DietaryView({ dataset, role }: { dataset: HubDataset; role: StaffRole }) {
  const [classCode, setClassCode] = useState<ClassCode | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const all = useMemo(() => dataset.alerts
    .filter(a => canViewAlert(a, role) && (a.alertType === 'alergia_alimentar' || a.alertType === 'restricao_religiosa'))
    .sort((a, b) => (a.severity === 'critico' ? 0 : 1) - (b.severity === 'critico' ? 0 : 1) || a.classCode.localeCompare(b.classCode) || a.studentName.localeCompare(b.studentName, 'pt-BR')),
  [dataset.alerts, role]);
  const rows = useMemo(() => {
    const q = foldText(search.trim());
    return all.filter(a => (classCode === 'ALL' || a.classCode === classCode) &&
      (!q || foldText(`${a.studentName} ${a.description} ${a.classCode}`).includes(q)));
  }, [all, classCode, search]);
  const classes = [...new Set(all.map(a => a.classCode))].sort();

  return <section className="page" aria-labelledby="dietary-page-title">
    <header className="page-head">
      <div className="min-w-0">
        <p className="page-kicker">Passeios e eventos</p>
        <h1 id="dietary-page-title">Restrições alimentares e alergias</h1>
        <p className="page-description">Somente leitura. Ocorrências, PEI, histórico familiar e registros de mentoria não aparecem neste perfil.</p>
      </div>
      <div className="stat stat-static"><span className="stat-value">{all.length}</span><span className="stat-label">orientações ativas</span></div>
    </header>
    <section className="card" aria-label="Lista de orientações alimentares">
      <div className="toolbar">
        <label className="toolbar-field">Turma
          <select value={classCode} onChange={e => setClassCode(e.target.value as ClassCode | 'ALL')}>
            <option value="ALL">Todas as turmas</option>
            {classes.map(code => <option key={code} value={code}>{classLabel(code)}</option>)}
          </select>
        </label>
        <label className="toolbar-field toolbar-grow">Buscar restrição alimentar ou estudante
          <input type="search" value={search} placeholder="Nome, alimento ou turma" onChange={e => setSearch(e.target.value)} />
        </label>
        <p className="list-count toolbar-end" role="status">{rows.length} de {all.length}</p>
      </div>
      {rows.length ? <div className="grid-wrap"><table className="grid-table">
        <thead><tr><th scope="col">Estudante</th><th scope="col">Turma</th><th scope="col">Tipo</th><th scope="col">Severidade</th><th scope="col">Orientação para eventos e saídas</th></tr></thead>
        <tbody>{rows.map(a => <tr key={a.id}>
          <th scope="row">{a.studentName}</th>
          <td data-label="Turma">{classLabel(a.classCode)}</td>
          <td data-label="Tipo">{a.alertType === 'alergia_alimentar' ? 'Alergia alimentar' : 'Restrição religiosa'}</td>
          <td data-label="Severidade"><span className={'chip chip-static ' + (a.severity === 'critico' ? 'chip-danger' : a.severity === 'atencao' ? 'chip-warn' : '')}>{SEVERITY[a.severity] ?? a.severity}</span></td>
          <td data-label="Orientação">{a.description}</td>
        </tr>)}</tbody>
      </table></div> : <EmptyState title="Nenhuma restrição encontrada">Ajuste a turma ou a busca.</EmptyState>}
    </section>
  </section>;
}
