import { useId, useState, type FormEvent } from 'react';
import { Lock, LockOpen, Save, ShieldCheck, Trash2 } from 'lucide-react';
import type { HubDataset, StaffRole, Student, TeamMember } from '../types/pedagogical';
import type { DocCheckInput } from '../lib/reconciliation';
import { canViewAuditLogs, ROLE_LABELS } from '../lib/pedagogicalLogic';
import type { WorkspaceEntry } from './WorkspaceV2';
import { StudentDirectory } from './StudentDirectory';
import type { RegistrationTab } from './StudentRegistration';
import { ImportReconciliation } from './ImportReconciliation';
import { HistoricalReviewPanel } from './HistoricalReviewPanel';
import { SyncProbePanel } from './SyncProbePanel';
import { SharedBackupPanel } from './SharedBackupPanel';
import { BaseAuditPanel } from './BaseAuditPanel';
import type { HistoryDraft } from '../lib/historicalReview';
import { TeamPanel } from './TeamPanel';
import { EmptyState, Field, PageHelp, Tabs, describedBy } from './ui';

export type AdminTab = 'students' | 'team' | 'data' | 'review' | 'history' | 'access';
export type DataMode = 'demo' | 'presentation' | 'local' | 'invite' | 'institutional';

export type VaultControls = {
  exists: boolean | null; busy: boolean; error: string; dirty: boolean;
  onImport: (file: File, password: string) => void;
  onUnlock: (password: string) => void;
  onDelete: () => void; onSave: () => void; onLock: () => void; onCloseInvite?: () => void;
};

type Props = {
  tab: AdminTab; onTab: (tab: AdminTab) => void; dataMode: DataMode;
  dataset: HubDataset; role: StaffRole;
  entries: WorkspaceEntry[]; vault: VaultControls; roleLocked: boolean;
  onAddStudents: (tab: RegistrationTab) => void;
  onEditStudent: (student: Student) => void;
  onOpenStudent: (student: Student) => void;
  onCheck: (input: DocCheckInput) => void;
  today: string;
  onReviewHistory: (candidateId:string,draft:HistoryDraft)=>Promise<string|null>;
  onChangeRole: (role: StaffRole) => void;
  team: TeamMember[]; meId?: string;
  onSaveTeam: (team: TeamMember[], message: string) => void;
  onChooseMe: (id: string) => void;
  /** Base compartilhada: conta Google em uso e estado da gravação. */
  myEmail?: string;
  shared?: { pending: number; error: string; savedAt: number | null };
};

const RBAC: { role: StaffRole; canSee: string; canEdit: string }[] = [
  { role: 'coordenacao', canSee: 'Tudo, incluindo PEI, saúde, família, ocorrências restritas e auditoria.', canEdit: 'Tudo, além de cadastro, importação, cofre e decisões do conselho.' },
  { role: 'mentor', canSee: 'Fichas das turmas, projetos, reuniões de mentoria e college e alertas não restritos.', canEdit: 'Registros na linha do tempo, projetos, apoios e registros detalhados.' },
  { role: 'professor', canSee: 'Turmas, interesses, clubs, olimpíadas, projetos, restrições alimentares e sinal de PEI (sem laudo).', canEdit: 'Observações gerais, contribuições ao conselho e indicação de apoio.' },
  { role: 'apoio_eventos', canSee: 'Somente a lista de restrições alimentares e alergias.', canEdit: 'Nada: somente leitura.' },
];

export function AdminView({ tab, onTab, dataMode, dataset, role, entries, vault, roleLocked, onAddStudents, onEditStudent, onOpenStudent, onCheck, today, onReviewHistory, onChangeRole, team, meId, onSaveTeam, onChooseMe, myEmail, shared }: Props) {
  const current: AdminTab = tab;
  return <section className="page" aria-labelledby="admin-title">
    <header className="page-head">
      <div className="min-w-0">
        <p className="page-kicker">Administração</p>
        <h1 id="admin-title">Dados, cadastro e controle de acesso</h1>
        <p className="page-description">Tarefas da coordenação: cadastrar e editar a equipe e os estudantes, abrir ou salvar a base real, conferir a importação e consultar a auditoria.</p>
        <PageHelp screen="admin" />
      </div>
    </header>
    <Tabs label="Seções da administração" idPrefix="admin" value={current} onChange={onTab} items={[
      { id: 'students', label: 'Estudantes' },
      { id: 'team', label: `Equipe (${team.filter(m => m.active).length})` },
      { id: 'data', label: dataMode === 'institutional' ? 'Base compartilhada' : 'Base de dados e cofre' },
      { id: 'review', label: 'Conferência das planilhas' },
      { id: 'history', label: 'Histórico importado', hidden: dataset.sourceMode!=='local'||role!=='coordenacao' },
      { id: 'access', label: `Perfis e auditoria (${dataset.auditLogs.length})` },
    ]} />
    <div id="admin-panel" role="tabpanel" aria-labelledby={'admin-tab-' + current} className="stack">
      {current === 'students' && <StudentDirectory students={dataset.students} onAdd={onAddStudents} onEdit={onEditStudent} onOpen={onOpenStudent} />}
      {current === 'team' && <TeamPanel team={team} meId={meId} mode={dataMode} myEmail={myEmail} onSave={onSaveTeam} onChooseMe={onChooseMe} />}
      {current === 'data' && <><VaultPanel mode={dataMode} vault={vault} studentCount={dataset.students.length} shared={shared} />{dataMode==='institutional'&&<SharedBackupPanel blocked={!!shared?.pending||!!shared?.error}/>}</>}
      {current === 'review' && <>{dataset.sourceMode==='local'&&<BaseAuditPanel dataset={dataset} entries={entries} onHistory={()=>onTab('history')}/>}<ImportReconciliation dataset={dataset} entries={entries} onCheck={onCheck} /></>}
      {current === 'history' && dataset.sourceMode==='local' && role==='coordenacao' && <HistoricalReviewPanel dataset={dataset} today={today} onSave={onReviewHistory}/>}
      {current === 'access' && <AccessPanel dataset={dataset} role={role} roleLocked={roleLocked} onChangeRole={onChangeRole} institutional={dataMode==='institutional'} />}
    </div>
  </section>;
}

function VaultPanel({ mode, vault, studentCount, shared }: { mode: DataMode; vault: VaultControls; studentCount: number; shared?: Props['shared'] }) {
  const uid = useId();
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [localError, setLocalError] = useState('');
  const error = localError || vault.error;
  const weak = !vault.exists && password.length > 0 && password.length < 12;
  const mismatch = !vault.exists && confirmation.length > 0 && confirmation !== password;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setLocalError('');
    if (vault.exists) { if (password) vault.onUnlock(password); return; }
    if (!file) { setLocalError('Escolha o arquivo JSON da base real.'); return; }
    if (password.length < 12 || password !== confirmation) { setLocalError('Use uma senha de pelo menos 12 caracteres e confirme-a.'); return; }
    vault.onImport(file, password);
  };

  if (mode === 'institutional') return <section className="card" aria-labelledby="shared-title"><div className="card-head"><div><h2 id="shared-title">Base compartilhada da coordenação</h2>
    <p>{studentCount} estudantes. Cada alteração é salva no banco da escola logo em seguida e aparece para toda a coordenação, sem botão de salvar. Só entram as contas Google com e-mail cadastrado na Equipe.</p></div></div>
    {shared?.error ? <p role="alert" className="notice notice-danger">{shared.error}</p> : shared?.pending ? <p role="status" className="notice">Salvando alterações…</p> : <p className="notice notice-ok">Tudo salvo na base compartilhada.</p>}
    <p className="item-meta"><ShieldCheck size={14} aria-hidden="true" className="inline-flex" /> Se duas pessoas alterarem o mesmo campo ao mesmo tempo, vale a última gravação. Para a revisão histórica da mesma origem, só a primeira confirmação é aceita. Para retirar o acesso de alguém, desative a pessoa na Equipe.</p>
    <SyncProbePanel/></section>;
  if (mode === 'presentation') return <section className="card"><div className="card-head"><div><h2>Modo apresentação</h2>
    <p>Somente dados fictícios. O cofre local fica indisponível para não misturar a demonstração com dados reais.</p></div></div></section>;
  if (mode === 'invite') return <section className="card"><div className="card-head"><div><h2>Base real por convite</h2>
    <p>Alterações valem só nesta sessão: não há sincronização nem salvamento.</p></div>
    {vault.onCloseInvite && <button type="button" className="btn btn-secondary" onClick={vault.onCloseInvite}>Encerrar sessão privada</button>}</div></section>;

  if (mode === 'local') return <section className="card" aria-labelledby="vault-open-title">
    <div className="card-head"><div><h2 id="vault-open-title"><LockOpen size={18} aria-hidden="true" className="inline-flex" /> Base real aberta</h2>
      <p>{studentCount} estudantes. O cofre fica cifrado neste navegador; salve antes de fechar a aba.</p></div></div>
    {vault.dirty ? <p role="status" className="notice">Há alterações não salvas.</p> : <p className="notice notice-ok">Tudo salvo no cofre.</p>}
    <div className="form-actions">
      <button type="button" className="btn btn-primary" disabled={vault.busy || !vault.dirty} onClick={vault.onSave}><Save size={16} aria-hidden="true" /> Salvar alterações</button>
      <button type="button" className="btn btn-secondary" disabled={vault.busy} onClick={vault.onLock}><Lock size={16} aria-hidden="true" /> Bloquear base</button>
    </div>
    {vault.error && <p role="alert" className="field-error">{vault.error}</p>}
  </section>;

  return <section className="card" aria-labelledby="vault-title">
    <div className="card-head"><div>
      <h2 id="vault-title">{vault.exists ? 'Desbloquear a base real' : 'Importar a base real'}</h2>
      <p>{vault.exists ? 'Há uma base cifrada salva neste navegador. Digite a senha para abrir.' : 'O arquivo JSON gerado a partir das planilhas é cifrado e guardado só neste navegador.'}</p>
    </div></div>
    {vault.exists === null ? <p role="status" className="muted-block">Verificando o cofre deste navegador…</p> :
      <form className="record-form" onSubmit={submit} noValidate aria-label={vault.exists ? 'Desbloquear base real' : 'Importar base real'}>
        <div className="form-grid">
          {!vault.exists && <Field id={uid + '-file'} label="Base real (JSON)" required hint="Arquivo gerado pelo script de importação local.">
            <input id={uid + '-file'} type="file" accept=".json,application/json" aria-describedby={uid + '-file-hint'}
              onChange={e => { setFile(e.target.files?.[0] ?? null); setLocalError(''); }} />
          </Field>}
          <Field id={uid + '-password'} label="Senha do cofre" required error={weak ? 'A senha precisa de pelo menos 12 caracteres.' : undefined}
            hint={vault.exists ? undefined : 'Pelo menos 12 caracteres. Sem ela não há como recuperar os dados.'}>
            <input id={uid + '-password'} type="password" value={password} data-autofocus
              autoComplete={vault.exists ? 'current-password' : 'new-password'} aria-invalid={weak}
              aria-describedby={describedBy(uid + '-password', weak ? 'x' : undefined, !vault.exists)}
              onChange={e => { setPassword(e.target.value); setLocalError(''); }} />
          </Field>
          {!vault.exists && <Field id={uid + '-confirm'} label="Confirmar senha" required error={mismatch ? 'As senhas não coincidem.' : undefined}>
            <input id={uid + '-confirm'} type="password" value={confirmation} autoComplete="new-password" aria-invalid={mismatch}
              aria-describedby={describedBy(uid + '-confirm', mismatch ? 'x' : undefined)}
              onChange={e => { setConfirmation(e.target.value); setLocalError(''); }} />
          </Field>}
        </div>
        {error && <p role="alert" className="field-error">{error}</p>}
        <div className="form-actions">
          {vault.exists && <button type="button" className="btn btn-ghost" disabled={vault.busy} onClick={vault.onDelete}><Trash2 size={16} aria-hidden="true" /> Remover cópia local</button>}
          <button type="submit" className="btn btn-primary" disabled={vault.busy || (vault.exists ? !password : false)}>
            {vault.busy ? 'Processando…' : vault.exists ? 'Desbloquear base real' : 'Importar e salvar base real'}</button>
        </div>
      </form>}
    <p className="item-meta"><ShieldCheck size={14} aria-hidden="true" className="inline-flex" /> O cofre não é sincronizado; limpar os dados do navegador pode apagá-lo. Guarde o arquivo original e a senha em local seguro e nunca envie o JSON a serviços externos.</p>
  </section>;
}

function AccessPanel({ dataset, role, roleLocked, onChangeRole, institutional }: { dataset: HubDataset; role: StaffRole; roleLocked: boolean; onChangeRole: (role: StaffRole) => void; institutional:boolean }) {
  const canSeeAudit = canViewAuditLogs(role);
  return <>
    <section className="card" aria-labelledby="rbac-title">
      <div className="card-head"><div><h2 id="rbac-title">O que cada perfil vê e pode fazer</h2>
        {institutional?<p>Todos os membros ativos da lista de acesso têm leitura e edição integral no banco institucional, inclusive dados restritos. A tabela abaixo descreve apenas os perfis de interface, não permissões independentes no Firestore.</p>:<p>Perfis usados para organizar a interface nos modos de demonstração e local.</p>}</div></div>
      <div className="grid-wrap"><table className="grid-table">
        <thead><tr><th scope="col">Perfil</th><th scope="col">Pode ver</th><th scope="col">Pode alterar</th>{!roleLocked && <th scope="col"><span className="sr-only">Simular</span></th>}</tr></thead>
        <tbody>{RBAC.map(row => <tr key={row.role}>
          <th scope="row">{ROLE_LABELS[row.role]}{role === row.role && <small className="item-meta block">Perfil ativo</small>}</th>
          <td data-label="Pode ver">{row.canSee}</td>
          <td data-label="Pode alterar">{row.canEdit}</td>
          {!roleLocked && <td className="cell-actions"><button type="button" className="btn btn-secondary btn-sm" disabled={role === row.role} onClick={() => onChangeRole(row.role)}>{role === row.role ? 'Ativo' : 'Testar perfil'}</button></td>}
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="card" aria-labelledby="audit-title">
      <div className="card-head"><div><h2 id="audit-title">Trilha de auditoria</h2>
        <p>Quem consultou dados sensíveis, criou registros, alterou status ou exportou relatórios nesta base.</p></div></div>
      {!canSeeAudit ? <EmptyState title="Acesso restrito à coordenação" /> : !dataset.auditLogs.length ? <EmptyState title="Nenhuma ação registrada ainda" /> :
        <div className="grid-wrap"><table className="grid-table">
          <thead><tr><th scope="col">Data e hora</th><th scope="col">Responsável</th><th scope="col">Ação</th><th scope="col">Detalhe</th></tr></thead>
          <tbody data-testid="audit-log-tbody">{dataset.auditLogs.map(log => <tr key={log.id}>
            <th scope="row" className="tabular-nums">{log.timestamp}</th>
            <td data-label="Responsável">{log.actorName} · {ROLE_LABELS[log.actorRole]}</td>
            <td data-label="Ação"><code>{log.action}</code></td>
            <td data-label="Detalhe">{log.details}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </>;
}
