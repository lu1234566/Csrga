import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { HubDataset, StaffRole } from '../types/pedagogical';
import type { ClassScope } from '../lib/classScope';
import { canUseStaffReport } from '../lib/meetingReport';
import { canViewAlert } from '../lib/pedagogicalLogic';
import { formatSchoolDate } from '../lib/schoolDate';
import { classLabel, foldText } from '../lib/text';
import { StudentMeetingReports } from './StudentMeetingReports';
import { InstitutionalExport } from './InstitutionalExport';
import { EmptyState, PageHelp, Tabs } from './ui';

export type ReportTab = 'individual' | 'batch' | 'dietary';

type Props = {
  dataset: HubDataset; fullDataset: HubDataset; scope: ClassScope; role: StaffRole; today: string; institutional: boolean;
  studentId: string; onStudentChange: (id: string) => void;
  onLogReportExport: (title: string, targetId: string) => void;
};

export function ReportsView({ dataset, fullDataset, scope, role, today, institutional, studentId, onStudentChange, onLogReportExport }: Props) {
  const staff = canUseStaffReport(role);
  const [tab, setTab] = useState<ReportTab>('individual');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const current = tab === 'batch' && !staff || tab === 'dietary' && role !== 'coordenacao' ? 'individual' : tab;
  const student = dataset.students.find(s => s.id === studentId);
  const { options, matchCount } = useMemo(() => {
    const q = foldText(search.trim());
    const matches = (s: HubDataset['students'][number]) => !q || foldText(`${s.fullName} ${s.classCode} ${s.raCode}`).includes(q);
    const list = dataset.students
      .filter(s => matches(s) || s.id === studentId)
      .sort((a, b) => a.classCode.localeCompare(b.classCode) || a.fullName.localeCompare(b.fullName, 'pt-BR'));
    return { options: list, matchCount: dataset.students.filter(matches).length };
  }, [dataset.students, search, studentId]);
  const dietary = useMemo(() => dataset.alerts
    .filter(a => canViewAlert(a, role) && (a.alertType === 'alergia_alimentar' || a.alertType === 'restricao_religiosa'))
    .sort((a, b) => a.classCode.localeCompare(b.classCode) || a.studentName.localeCompare(b.studentName, 'pt-BR')), [dataset.alerts, role]);
  const local = dataset.sourceMode === 'local';
  const batchStudent = student ?? dataset.students[0];

  const printDietary = () => {
    if (role !== 'coordenacao') return;
    if (local && !window.confirm('Confirme que o destinatário é autorizado. O PDF fica fora do cofre local.')) return;
    onLogReportExport('Orientações alimentares para eventos', 'orientacoes-eventos');
    setNotice('Lista preparada e registrada na auditoria.');
    window.setTimeout(() => setNotice(''), 4000);
    window.print();
  };

  return <section className="page print-only-container" aria-labelledby="reports-title">
    <header className="page-head no-print">
      <div className="min-w-0">
        <p className="page-kicker">Relatórios</p>
        <h1 id="reports-title">Relatórios e documentos</h1>
        <p className="page-description">Pauta de reunião com a família, PDFs da turma e listas para eventos. A pauta do conselho fica na tela Conselho.</p>
        <PageHelp screen="reports" />
      </div>
    </header>

    {institutional ? <InstitutionalExport role={role} students={fullDataset.students} scope={scope} /> : <>
      <div className="no-print">
        <Tabs label="Tipo de relatório" idPrefix="reports" value={current} onChange={id => { setTab(id); setNotice(''); }} items={[
          { id: 'individual', label: 'Relatório individual' },
          { id: 'batch', label: 'PDFs por turma (ZIP)', hidden: !staff },
          { id: 'dietary', label: 'Orientações alimentares', hidden: role !== 'coordenacao' },
        ]} />
      </div>
      <div id="reports-panel" role="tabpanel" aria-labelledby={'reports-tab-' + current} className="stack">
        {current === 'individual' && <section className="card" aria-label="Relatório individual">
          <div className="toolbar no-print">
            <label className="toolbar-field">Buscar estudante
              <input type="search" value={search} placeholder="Nome, turma ou RA" onChange={e => setSearch(e.target.value)} />
            </label>
            <label className="toolbar-field toolbar-grow" htmlFor="report-student-select">Estudante do relatório
              <select id="report-student-select" value={student ? student.id : ''} onChange={e => onStudentChange(e.target.value)}>
                <option value="">Escolha um estudante</option>
                {options.map(s => <option key={s.id} value={s.id}>{s.fullName} ({classLabel(s.classCode)}{s.raCode ? ' · ' + s.raCode : ''})</option>)}
              </select>
            </label>
          </div>
          {!matchCount && <p className="muted-block no-print" role="status">Nenhum estudante corresponde à busca.</p>}
          {student
            ? <StudentMeetingReports key={role + '-' + (dataset.sourceMode ?? 'demo') + '-' + student.id} dataset={fullDataset} scope={scope}
              mode="single" role={role} student={student} onLogReportExport={onLogReportExport} />
            : <EmptyState title={dataset.students.length ? 'Escolha um estudante' : 'Nenhum estudante disponível'}>
              {dataset.students.length ? 'Selecione acima para configurar, revisar e baixar a pauta da reunião.' : 'Importe ou cadastre estudantes na Administração.'}
            </EmptyState>}
        </section>}

        {current === 'batch' && staff && <section className="card" aria-label="PDFs por turma">
          {batchStudent ? <StudentMeetingReports key={'batch-' + role + '-' + (dataset.sourceMode ?? 'demo')} dataset={fullDataset} scope={scope}
            mode="batch" role={role} student={batchStudent} onLogReportExport={onLogReportExport} />
            : <EmptyState title="Nenhum estudante disponível" />}
        </section>}

        {current === 'dietary' && role === 'coordenacao' && <section className="card report-preview" data-testid="printable-report-preview" aria-labelledby="dietary-title">
          <div className="card-head no-print">
            <div><h2 id="dietary-title-screen">Orientações alimentares para eventos</h2><p>Somente o necessário para a equipe autorizada de passeios e eventos.</p></div>
            <button type="button" className="btn btn-secondary" onClick={printDietary}><Printer size={16} aria-hidden="true" /> Imprimir lista</button>
          </div>
          {notice && <p role="status" className="notice notice-ok no-print">{notice}</p>}
          <div className="report-brand">
            <img src="/brand/positivo-internacional.jpg" alt="" />
            <div><strong>Colégio Positivo Internacional</strong><p>Mentoria360 · {local ? 'Uso restrito' : 'Dados fictícios'} · {formatSchoolDate(today)}</p></div>
          </div>
          <h2 id="dietary-title" className="section-title">Orientações alimentares — {dietary.length} {dietary.length === 1 ? 'estudante' : 'estudantes'}</h2>
          <p className="item-meta">Não compartilhar com famílias ou grupos públicos.</p>
          {dietary.length ? <div className="grid-wrap"><table className="plain-table">
            <thead><tr><th>Turma</th><th>Estudante</th><th>Orientação</th></tr></thead>
            <tbody>{dietary.map(a => <tr key={a.id}><td>{classLabel(a.classCode)}</td><td>{a.studentName}</td><td>{a.description}</td></tr>)}</tbody>
          </table></div> : <p className="muted-block">Nenhuma orientação cadastrada.</p>}
        </section>}
      </div>
    </>}
  </section>;
}
