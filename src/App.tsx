import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Lock, Menu, Plus, Save, UserRound, X } from 'lucide-react';
import { addStudentRows, canRegisterStudents, mergeStudentEdit, removeStudent, studentChanges, studentHasHistory, updateStudent, type StudentInput, type StudentRow } from './lib/studentRegistration';
import { privateLinkMode } from './lib/privateLink';
import { DOC_CHECK_MODULE, makeDocCheck, type DocCheckInput } from './lib/reconciliation';
import { makeCouncilEntry, type CouncilDecisionDraft } from './lib/councilDecision';
import { getTodayIso } from './lib/schoolDate';
import { projectWorkspace, workspaceId } from './lib/workspaceProjection';
import { sharedConfigured } from './lib/sharedConfig';
import { saveStaffAccess } from './lib/firebase';
import { applyDatasetChanges, applyEntryChanges } from './lib/sharedStore';
import { historicalCandidates, makeReviewedHistory, type HistoryDraft } from './lib/historicalReview';
import { readPrivateBase } from './lib/privateImport';
import { hasPrivateVault, writePrivateVault, openPrivateVault, removePrivateVault } from './lib/privateVault';
import { scopeDataset } from './lib/classScope';
import { computeCoverage, DEFAULT_CONTACT_TARGET } from './lib/coverage';
import { countFollowUps, makeFollowUpRows } from './lib/followUps';
import { accessChanges, activeTeam, myFollowUps, readStoredMember, storeMember } from './lib/team';
import { initials } from './lib/text';
import { presentationMode } from './lib/presentationMode';
import { rebaseDemoDates } from './lib/demoDates';
import { withDemoTeam } from './data/demoTeam';
import {
  getAllowedTimelineCategoriesForRole, MILESTONE_STATUS_LABELS, ROLE_LABELS, SUPPORT_STATUS_LABELS,
} from './lib/pedagogicalLogic';
import { createPresentationDataset } from './data/presentation';
import { generateSeedDataset2026 } from './data/seed2026';
import { PrivateLinkGate } from './components/PrivateLinkGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { ClassesView, type ClassFocus, type ClassTab } from './components/ClassesView';
import { StudentPage } from './components/StudentPage';
import { StudentPicker } from './components/StudentPicker';
import { CouncilView } from './components/CouncilView';
import { ReportsView } from './components/ReportsView';
import { AdminView, type AdminTab, type DataMode } from './components/AdminView';
import { DietaryView } from './components/DietaryView';
import { SharedGate, type SharedSession } from './components/SharedGate';
import { SyncIndicator } from './components/SyncIndicator';
import { WorkspaceV2, type WorkspaceEntry } from './components/WorkspaceV2';
import { StudentEditForm, StudentRegistration, type RegisterResult, type RegistrationTab } from './components/StudentRegistration';
import { QuickRecordModal } from './components/QuickRecordModal';
import { PresentationGuide, type PresentationStep } from './components/PresentationGuide';
import { TeamPicker } from './components/TeamPicker';
import { QuickGuide } from './components/QuickGuide';
import { Dialog } from './components/ui';
import type {
  ActiveView, AuditLog, ClassCode, HubDataset, MilestoneStatus, StaffRole, Student, SupportStatus, TeamMember, TimelineRecord,
} from './types/pedagogical';

const VIEW_TITLES: Record<ActiveView, string> = {
  home: 'Início', classes: 'Turmas', student: 'Estudante', council: 'Conselho', reports: 'Relatórios', admin: 'Administração', dietary: 'Restrições alimentares',
};
const BACK_LABELS: Partial<Record<ActiveView, string>> = {
  home: 'Voltar ao início', classes: 'Voltar à turma', council: 'Voltar ao conselho', reports: 'Voltar aos relatórios', student: 'Voltar à busca', admin: 'Voltar à administração',
};

function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const demoDataset = () => withDemoTeam(rebaseDemoDates(generateSeedDataset2026(), getTodayIso()));
function loadInitialDataset(): HubDataset { return presentationMode ? createPresentationDataset() : demoDataset(); }
const scrollTop = () => window.scrollTo({ top: 0 });
/** Pergunta "Quem está usando?" ao abrir uma base com equipe quando ninguém foi escolhido neste computador. */
function needsWho(dataset: HubDataset, mode: string, chosen?: string) {
  const people = activeTeam(dataset);
  const id = chosen ?? readStoredMember(mode);
  return people.length > 0 && !people.some(m => m.id === id);
}
const firstName = (name: string) => name.replace(/^(Profa?\.|Coord\.|Dra?\.)\s+/i, '').split(' ')[0];

function AppShell({ initialPrivateDataset, onCloseLink, shared }: { initialPrivateDataset?: HubDataset; onCloseLink?: () => void; shared?: SharedSession } = {}) {
  const [dataset, setDataset] = useState<HubDataset>(() => shared?.initial.dataset ?? initialPrivateDataset ?? loadInitialDataset());
  const [presentationStep, setPresentationStep] = useState<PresentationStep | null>('inicio');
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [activeRole, setActiveRole] = useState<StaffRole>('coordenacao');
  const [classFilter, setClassFilter] = useState<ClassCode | 'ALL'>('ALL');
  const [classFocus, setClassFocus] = useState<ClassFocus>('all');
  const [classTab, setClassTab] = useState<ClassTab>('grid');
  const [contactTarget, setContactTarget] = useState(DEFAULT_CONTACT_TARGET);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [returnView, setReturnView] = useState<ActiveView>('home');
  const [openRecordOnStudent, setOpenRecordOnStudent] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [reportStudentId, setReportStudentId] = useState('');
  const [adminTab, setAdminTab] = useState<AdminTab>('students');
  const [quickRecord, setQuickRecord] = useState<{ open: boolean; studentId?: string }>({ open: false });
  const [registrationTab, setRegistrationTab] = useState<RegistrationTab | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [homeScope, setHomeScope] = useState<'mine' | 'all'>('mine');
  // Quem está usando: escolha por modo de dados. Só o identificador vai para o navegador; o nome fica na base.
  const [chosenMember, setChosenMember] = useState<Partial<Record<string, string>>>({});
  const [whoOpen, setWhoOpen] = useState(() => Boolean(initialPrivateDataset && privateLinkMode && needsWho(initialPrivateDataset, 'invite')));

  // Base compartilhada: a conta Google vem da tela de entrada; as alterações vão para o banco logo em seguida.
  const authUser = shared?.user ?? null;
  const authLoading = false;
  const isPrivate = dataset.sourceMode === 'local';
  const [workspaceEntries, setWorkspaceEntries] = useState<WorkspaceEntry[]>(() => shared?.initial.entries ?? []);
  const [vaultExists, setVaultExists] = useState<boolean | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [sessionPassword, setSessionPassword] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState<{ dataset: HubDataset; entries: WorkspaceEntry[] } | null>(null);
  const dirty = !privateLinkMode && isPrivate && (dataset !== savedSnapshot?.dataset || workspaceEntries !== savedSnapshot?.entries);
  const dataMode: DataMode = authUser ? 'institutional' : privateLinkMode ? 'invite' : isPrivate ? 'local' : presentationMode ? 'presentation' : 'demo';
  const homeMode = dataMode === 'presentation' ? 'demo' : dataMode;
  const team = useMemo(() => activeTeam(dataset), [dataset]);
  const meId = chosenMember[dataMode] ?? (dataMode === 'presentation' || dataMode === 'institutional' ? '' : readStoredMember(dataMode));
  const authEmail = authUser?.email?.trim().toLowerCase() ?? '';
  // Na base compartilhada, "quem está usando" é a pessoa da equipe com o e-mail da conta Google.
  const me: TeamMember | undefined = authUser ? team.find(m => m.email === authEmail) : team.find(m => m.id === meId);
  /** Aviso no fim das mensagens: só o cofre local precisa de "Salvar alterações". */
  const vaultHint = dataMode === 'local' ? ' Salve as alterações no cofre.' : '';

  const sync = shared?.sync;
  useEffect(() => {
    if (!sync) return;
    let replaying = true;
    sync.onRemote(changes => {
      const apply = () => {
        setDataset(prev => applyDatasetChanges(prev, changes, sync.context));
        setWorkspaceEntries(prev => applyEntryChanges(prev, changes, sync.context));
      };
      // Mudança de outra pessoa entra na tela na hora: um clique logo em seguida (salvar um formulário, por exemplo)
      // já trabalha sobre a base com essa mudança, e não sobre a tela anterior, o que a esconderia aqui.
      if (replaying) apply(); else flushSync(apply);
    });
    replaying = false;
    return () => sync.onRemote(null);
  }, [sync]);
  useEffect(() => { sync?.push({ dataset, entries: workspaceEntries }); }, [sync, dataset, workspaceEntries]);
  const scope = me ? homeScope : 'all';

  useEffect(() => {
    if (presentationMode || privateLinkMode) return;
    let mounted = true;
    void Promise.resolve().then(() => hasPrivateVault()).then(exists => {
      if (mounted) setVaultExists(exists);
    }).catch(() => { if (mounted) setVaultError('Não foi possível verificar o cofre local.'); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const today = getTodayIso();
  const viewDataset = useMemo(() => projectWorkspace(dataset, workspaceEntries, activeRole), [dataset, workspaceEntries, activeRole]);
  const scopedDataset = useMemo(() => scopeDataset(viewDataset, classFilter), [viewDataset, classFilter]);
  const currentUserUid = authUser?.uid ?? `local_${activeRole}`;
  const coverage = useMemo(() => computeCoverage(viewDataset, activeRole, today, contactTarget, currentUserUid),
    [viewDataset, activeRole, today, contactTarget, currentUserUid]);
  const sidebarCounts = useMemo(() => {
    const active = viewDataset.students.filter(s => s.status === 'ativo');
    const supported = new Set(viewDataset.supportPlans.filter(p => p.status !== 'concluido').map(p => p.studentId));
    return {
      overdue: countFollowUps(scope === 'mine' ? myFollowUps(makeFollowUpRows(viewDataset, activeRole), me) : makeFollowUpRows(viewDataset, activeRole)).late,
      students: viewDataset.students.length,
      council: active.filter(s => s.councilAlert && !supported.has(s.id)).length,
    };
  }, [viewDataset, activeRole, scope, me]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(curr => (curr === msg ? null : curr)), 4000);
  }, []);

  // A base privada fica cifrada neste navegador e só é decifrada na sessão ativa. Nunca enviar dados de estudantes para a nuvem.
  const currentUserName = authUser ? me?.name || authUser.displayName || authUser.email || 'Coordenação' : me ? me.name : privateLinkMode ? 'Sessão por convite da coordenação' : isPrivate ? 'Sessão local (sem autenticação)' :
    (activeRole === 'coordenacao' ? 'Coord. Patrícia Duarte' : activeRole === 'mentor' ? 'Prof. Henrique Bastos' : activeRole === 'professor' ? 'Profa. Carla Rezende' : 'Equipe de Eventos');

  const appendAudit = useCallback((action: string, targetType: string, targetId: string, details: string) => {
    const entry: AuditLog = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorUid: currentUserUid, actorName: currentUserName, actorRole: activeRole,
      action, targetType, targetId, details, timestamp: nowFormatted(),
    };
    setDataset(prev => ({ ...prev, auditLogs: [entry, ...prev.auditLogs] }));
  }, [activeRole, currentUserName, currentUserUid]);

  const resetNavigation = (view: ActiveView = 'home') => {
    setActiveView(view); setClassFilter('ALL'); setClassFocus('all'); setClassTab('grid');
    setSelectedStudentId(null); setOpenRecordOnStudent(false); setReportStudentId(''); setQuickRecord({ open: false }); setRegistrationTab(null); setEditingStudentId(null);
  };

  const handleChangeRole = (role: StaffRole) => {
    if (isPrivate || authUser || authLoading) return;
    setActiveRole(role);
    resetNavigation(role === 'apoio_eventos' ? 'dietary' : 'home');
    if (presentationMode) setPresentationStep(null);
    showToast(`Visão alterada para: ${ROLE_LABELS[role]}`);
  };


  const activatePrivate = (imported: HubDataset, entries: WorkspaceEntry[], password: string) => {
    setDataset(imported); setActiveRole('coordenacao'); resetNavigation('home'); setWorkspaceEntries(entries);
    setSavedSnapshot({ dataset: imported, entries }); setSessionPassword(password); setVaultError('');
    setHomeScope('mine'); setWhoOpen(needsWho(imported, 'local', chosenMember.local));
  };
  const handlePrivateImport = async (file: File, password: string) => {
    if (vaultBusy || vaultExists !== false || authUser || authLoading) return;
    setVaultBusy(true); setVaultError('');
    try {
      if (await hasPrivateVault()) throw new Error('Já existe uma base salva. Desbloqueie-a ou remova-a antes de importar outra.');
      const imported = await readPrivateBase(file);
      await writePrivateVault({ dataset: imported, entries: [] }, password, true);
      setVaultExists(true); activatePrivate(imported, [], password);
      showToast(`${imported.students.length} cadastros reais carregados e base cifrada salva neste navegador.`);
    } catch (e) { setVaultError(e instanceof Error ? e.message : 'Falha ao salvar a base.'); } finally { setVaultBusy(false); }
  };
  const unlockPrivate = async (password: string) => {
    if (vaultBusy || authUser || authLoading) return;
    setVaultBusy(true); setVaultError('');
    try { const snapshot = await openPrivateVault(password); activatePrivate(snapshot.dataset, snapshot.entries, password); showToast('Base real desbloqueada.'); }
    catch (e) { setVaultError(e instanceof Error ? e.message : 'Falha ao abrir o cofre.'); } finally { setVaultBusy(false); }
  };
  const savePrivate = async () => {
    if (!isPrivate || vaultBusy || !sessionPassword) return;
    setVaultBusy(true); setVaultError('');
    try { const snapshot = { dataset, entries: workspaceEntries }; await writePrivateVault(snapshot, sessionPassword); setSavedSnapshot(snapshot); showToast('Base e registros salvos no cofre local.'); }
    catch (e) { setVaultError(e instanceof Error ? e.message : 'Falha ao salvar.'); } finally { setVaultBusy(false); }
  };
  const lockPrivate = () => {
    if (dirty && !window.confirm('Bloquear a base local? Alterações desde o último salvamento serão perdidas.')) return;
    setSavedSnapshot(null); setDataset(demoDataset()); setWorkspaceEntries([]); resetNavigation('home'); setSessionPassword(''); setVaultError('');
  };
  const deletePrivate = async () => {
    if (!window.confirm('Remover a cópia local cifrada e todos os registros nela salvos? Mantenha seu arquivo original.')) return;
    try { await removePrivateVault(); setVaultExists(false); setVaultError(''); }
    catch { setVaultError('Não foi possível remover o cofre local.'); }
  };
  const handleSignOut = () => shared?.signOut();

  const canManageStudents = canRegisterStudents(activeRole);
  const handleStudentRegistration = (rows: StudentRow[], source: 'manual' | 'batch'): RegisterResult => {
    if (!canManageStudents) return { error: 'Cadastro indisponível neste perfil.' };
    try {
      const next = addStudentRows(dataset, rows, source, activeRole);
      setDataset(next);
      appendAudit('CADASTRO_ESTUDANTES', 'student', 'registration', rows.length + ' cadastro(s) por ' + source);
      return { ids: next.students.slice(dataset.students.length).map(s => s.id) };
    } catch (err) { return { error: err instanceof Error ? err.message : 'Não foi possível cadastrar.' }; }
  };
  const handleStudentUpdate = (id: string, input: StudentInput, opened: StudentInput): string | null => {
    if (!canManageStudents) return 'Edição indisponível neste perfil.';
    try {
      const before = dataset.students.find(s => s.id === id);
      // Only the fields changed in the form: what another coordinator saved since it opened stays.
      const next = updateStudent(dataset, id, before ? mergeStudentEdit(before, opened, input) : input, activeRole);
      const after = next.students.find(s => s.id === id);
      const changes = before && after ? studentChanges(before, after) : [];
      setEditingStudentId(null);
      if (!changes.length) { showToast('Nenhuma mudança no cadastro.'); return null; }
      setDataset(next);
      appendAudit('EDICAO_ESTUDANTE', 'student', id, 'Cadastro atualizado: ' + changes.join(', ') + '.');
      showToast(`Cadastro de ${after?.fullName ?? 'estudante'} atualizado (${changes.join(', ')}).${vaultHint}`);
      return null;
    } catch (err) { return err instanceof Error ? err.message : 'Não foi possível salvar o cadastro.'; }
  };
  const handleStudentRemove = (id: string) => {
    const student = dataset.students.find(s => s.id === id);
    if (!canManageStudents || !student) return;
    if (!window.confirm(`Excluir o cadastro de ${student.fullName}? Use só para corrigir um cadastro feito por engano.`)) return;
    try {
      setDataset(removeStudent(dataset, id, activeRole, workspaceEntries));
      appendAudit('EXCLUSAO_ESTUDANTE', 'student', id, 'Cadastro sem histórico excluído.');
      setEditingStudentId(null);
      if (selectedStudentId === id) setSelectedStudentId(null);
      showToast(`Cadastro de ${student.fullName} excluído.${vaultHint}`);
    } catch (err) { showToast(err instanceof Error ? err.message : 'Não foi possível excluir.'); }
  };

  const handleCreateTimelineRecord = (input: Omit<TimelineRecord, 'id'>) => {
    const newId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: TimelineRecord = { id: newId, ...input };
    const student = dataset.students.find(s => s.id === input.studentId);
    setDataset(prev => ({ ...prev, timelineRecords: [created, ...prev.timelineRecords] }));
    appendAudit('NOVO_REGISTRO_TIMELINE', 'timeline_record', newId,
      `Registro (${input.category}) adicionado para ${student?.fullName || input.studentId} [sigilo: ${input.visibilityLevel}].`);
    showToast(`Registro salvo${student ? ' para ' + student.fullName : ''}.${vaultHint}`);
  };

  const handleReviewHistory = async (candidateId:string,draft:HistoryDraft):Promise<string|null> => {
    if(activeRole!=='coordenacao'||!isPrivate)return 'Revisão disponível somente à coordenação na base privada.';
    const candidate=historicalCandidates(viewDataset).find(c=>c.id===candidateId);
    if(!candidate)return 'Origem indisponível. Atualize a lista.';
    try {
      const item=makeReviewedHistory(candidate,draft,{uid:currentUserUid,name:currentUserName},today);
      const audit:AuditLog={id:'aud_history_'+crypto.randomUUID(),actorUid:currentUserUid,actorName:currentUserName,
        actorRole:activeRole,action:'ORIGEM_HISTORICA_REVISADA',targetType:item.kind==='document'?'timeline_record':'academic_milestone',
        targetId:item.record.id,details:'Origem conferida e registro estruturado pela coordenação.',timestamp:nowFormatted()};
      if(sync)await sync.createReviewedHistory(item,audit);
      else setDataset(prev=>{
        if(item.kind==='document'){
          if(prev.timelineRecords.some(r=>r.id===item.record.id))return prev;
          return {...prev,timelineRecords:[item.record,...prev.timelineRecords],auditLogs:[audit,...prev.auditLogs]};
        }
        if(prev.milestones.some(m=>m.id===item.record.id))return prev;
        return {...prev,milestones:[...prev.milestones,item.record],auditLogs:[audit,...prev.auditLogs]};
      });
      showToast('Revisão registrada com a origem preservada.'+vaultHint);
      return null;
    } catch(error){return error instanceof Error?error.message:'Não foi possível registrar a revisão.';}
  };

  const handleDocumentCheck = (input: DocCheckInput) => {
    if (activeRole !== 'coordenacao') return;
    const link = dataset.legacyLinks.find(row => row.id === input.linkId);
    const student = dataset.students.find(row => row.id === link?.studentId);
    if (!link || !student) return;
    try {
      const entry = makeDocCheck(input, link, student.academicYear, getTodayIso());
      setWorkspaceEntries(prev => [...prev.filter(row => row.moduleId !== DOC_CHECK_MODULE || row.values.linkId !== link.id), ...(entry ? [entry] : [])]);
      appendAudit('RESULTADO_MANUAL_ACESSO', 'document_check', link.id, entry ? 'Resultado manual atualizado.' : 'Resultado manual removido.');
      showToast(dataMode === 'local' ? 'Resultado registrado. Salve as alterações no cofre.' : dataMode === 'institutional' ? 'Resultado registrado na base compartilhada.' : 'Resultado simulado, somente nesta sessão.');
    } catch { showToast('Não foi possível registrar este resultado.'); }
  };

  const handleSaveCouncilDecision = (draft: CouncilDecisionDraft, recordId?: string) => {
    if (activeRole !== 'coordenacao') return 'Registro não permitido neste perfil.';
    const student = viewDataset.students.find(s => s.id === draft.studentId);
    const id = recordId ? workspaceId(recordId) : undefined;
    const existing = id ? workspaceEntries.find(e => e.id === id) : undefined;
    if (!student || student.status !== 'ativo' || (recordId && !existing) || (existing && existing.year !== student.academicYear)) return 'Estudante ou decisão indisponível.';
    try {
      const entry = makeCouncilEntry(draft, { id: existing?.id ?? crypto.randomUUID(), year: student.academicYear, author: currentUserName, existing });
      setWorkspaceEntries(prev => existing ? prev.map(e => e.id === entry.id ? entry : e) : [...prev, entry]);
      appendAudit(existing ? 'DECISAO_CONSELHO_EDITADA' : 'DECISAO_CONSELHO_CRIADA', 'workspace', entry.id, 'Decisão pedagógica de conselho.');
      showToast(existing ? 'Decisão atualizada na pauta e nos próximos passos.' : 'Decisão registrada na pauta e nos próximos passos.');
    } catch (error) { return error instanceof Error ? error.message : 'Não foi possível registrar a decisão.'; }
  };

  const handleResolveFollowUp = (recordId: string) => {
    const entryId = workspaceId(recordId);
    if (entryId) {
      const entry = workspaceEntries.find(e => e.id === entryId);
      if (!entry || entry.status === 'Encerrado' || (entry.values.councilActionVersion === '1' && activeRole !== 'coordenacao')) return;
      setWorkspaceEntries(prev => prev.map(e => e.id === entryId ? { ...e, status: e.moduleId === 'council' ? 'Encerrado' : 'Resolvido', updatedAt: new Date().toISOString() } : e));
      appendAudit('ENCAMINHAMENTO_RESOLVIDO', 'workspace', entryId, 'Encaminhamento marcado como resolvido.');
      showToast('Próximo passo concluído.');
      return;
    }
    setDataset(prev => ({ ...prev, timelineRecords: prev.timelineRecords.map(r => r.id === recordId ? { ...r, followUpStatus: 'resolvido' } : r) }));
    appendAudit('ENCAMINHAMENTO_RESOLVIDO', 'timeline_record', recordId, 'Encaminhamento marcado como resolvido.');
    showToast('Próximo passo concluído.');
  };
  const canResolve = (record: TimelineRecord) => activeRole !== 'professor' && activeRole !== 'apoio_eventos' && (!record.councilDecision || activeRole === 'coordenacao');

  // ── Equipe e "quem está usando" ──────────────────────────────
  const canManageTeam = activeRole === 'coordenacao';
  const handleChooseMember = (id: string) => {
    const member = team.find(m => m.id === id);
    setChosenMember(prev => ({ ...prev, [dataMode]: member ? id : '' }));
    if (dataMode !== 'presentation') storeMember(dataMode, member ? id : '');
    setWhoOpen(false); setHomeScope('mine');
    if (member?.classCodes.length === 1) setClassFilter(member.classCodes[0]);
    showToast(member ? `Olá, ${firstName(member.name)}! O Início agora mostra o seu trabalho.` : 'Ninguém identificado neste computador. O Início mostra toda a coordenação.');
  };
  const openTeamAdmin = () => {
    if (!canManageTeam) return;
    setWhoOpen(false); setAdminTab('team'); setActiveView('admin'); setMobileMenuOpen(false);
    if (presentationMode) setPresentationStep(null);
    scrollTop();
  };
  const handleSaveTeam = (next: TeamMember[], message: string) => {
    if (!canManageTeam) return;
    const previous = dataset.team ?? [];
    setDataset(prev => ({ ...prev, team: next }));
    appendAudit('EQUIPE_ATUALIZADA', 'team', 'team', message.split('.')[0] + '.');
    // Base compartilhada: o e-mail da pessoa na equipe libera (ou retira) a entrada com Google.
    if (shared) {
      const changes = accessChanges(previous, next);
      if (changes.length) void saveStaffAccess(shared.user, changes).catch(() => showToast('A equipe foi salva, mas o banco recusou a mudança de acesso. Confira os e-mails: contas pessoais (Gmail, Hotmail…) só são liberadas no console do Firebase.'));
    }
  };
  const canAssign = (record: TimelineRecord) => Boolean(me) && canResolve(record);
  const handleAssignFollowUp = (record: TimelineRecord) => {
    if (!me || !canAssign(record)) return;
    const entryId = workspaceId(record.id);
    if (entryId) {
      if (!workspaceEntries.some(e => e.id === entryId)) return;
      setWorkspaceEntries(prev => prev.map(e => e.id === entryId ? { ...e, values: { ...e.values, owner: me.name }, updatedAt: new Date().toISOString() } : e));
      appendAudit('ENCAMINHAMENTO_ASSUMIDO', 'workspace', entryId, `Próximo passo assumido por ${me.name}.`);
    } else {
      setDataset(prev => ({ ...prev, timelineRecords: prev.timelineRecords.map(r => r.id === record.id ? { ...r, followUpOwner: me.name } : r) }));
      appendAudit('ENCAMINHAMENTO_ASSUMIDO', 'timeline_record', record.id, `Próximo passo assumido por ${me.name}.`);
    }
    showToast(`Este próximo passo agora está com você.${vaultHint}`);
  };
  const defaultOwner = me?.name ?? (dataMode === 'local' || dataMode === 'invite' ? '' : currentUserName);

  const handleUpdateMilestoneStatus = (milestoneId: string, stageStatus: MilestoneStatus) => {
    if (workspaceId(milestoneId)) { showToast('Edite esta etapa em Registros detalhados para manter os detalhes do projeto.'); return; }
    setDataset(prev => ({ ...prev, milestones: prev.milestones.map(m => m.id === milestoneId ? { ...m, stageStatus } : m) }));
    appendAudit('ATUALIZACAO_PROJETO', 'academic_milestone', milestoneId, `Etapa atualizada para "${MILESTONE_STATUS_LABELS[stageStatus]}".`);
    showToast(`Projeto atualizado para: ${MILESTONE_STATUS_LABELS[stageStatus]}`);
  };

  const handleUpdateSupportStatus = (planId: string, status: SupportStatus) => {
    const entryId = workspaceId(planId);
    if (entryId) {
      if (status === 'nao_frequenta') { showToast('Registre a ausência em Sessões e frequência.'); return; }
      setWorkspaceEntries(prev => prev.map(e => e.id === entryId ? { ...e, status: status === 'concluido' ? 'Encerrado' : status === 'voluntario' ? 'Voluntário' : 'Convocado', updatedAt: new Date().toISOString() } : e));
      appendAudit('ATUALIZACAO_APOIO', 'workspace', entryId, 'Status do apoio atualizado.');
      return;
    }
    setDataset(prev => ({ ...prev, supportPlans: prev.supportPlans.map(p => p.id === planId ? { ...p, status } : p) }));
    appendAudit('ATUALIZACAO_APOIO', 'support_plan', planId, `Status do apoio atualizado para "${SUPPORT_STATUS_LABELS[status]}".`);
    showToast(`Apoio atualizado: ${SUPPORT_STATUS_LABELS[status]}`);
  };

  const handleConvokeSupport = (student: Student, subject: string) => {
    const newId = crypto.randomUUID();
    setWorkspaceEntries(prev => [...prev, {
      id: newId, moduleId: 'support', studentId: student.id, year: student.academicYear,
      title: `Apoio em ${subject}`, status: 'Convocado', updatedAt: new Date().toISOString(),
      values: { subject, owner: currentUserName, reason: 'Acompanhamento indicado pelo Conselho de Classe.', family: 'Não informado' },
    }]);
    appendAudit('CONVOCACAO_APOIO', 'support_plan', newId, `${student.fullName} convocado(a) para apoio de ${subject} pelo Conselho.`);
    showToast(`${student.fullName} convocado(a) para apoio em ${subject}.`);
  };

  // ── Navegação ────────────────────────────────────────────────
  const selectView = (view: ActiveView) => {
    if (presentationMode) setPresentationStep(null);
    if (view === 'student') { setSelectedStudentId(null); setOpenRecordOnStudent(false); }
    if (view === 'home') { setClassFocus('all'); }
    setActiveView(view); scrollTop();
  };
  const rememberRecent = (id: string) => setRecentIds(prev => [id, ...prev.filter(x => x !== id)].slice(0, 6));
  const openStudent = (student: Student, newRecord = false) => {
    if (activeView !== 'student' || !selectedStudentId) setReturnView(activeView);
    setSelectedStudentId(student.id); setOpenRecordOnStudent(newRecord); setActiveView('student');
    rememberRecent(student.id);
    scrollTop();
  };
  const openClass = (code: ClassCode | 'ALL', focus: ClassFocus = 'all') => {
    setClassFilter(code); setClassFocus(focus); setClassTab('grid'); setActiveView('classes'); scrollTop();
  };
  const openFamilyReport = (studentId: string) => {
    if (presentationMode) setPresentationStep(null);
    setReportStudentId(studentId); setActiveView('reports'); scrollTop();
  };
  const goToVault = () => {
    if (presentationMode || authUser) return;
    if (activeRole !== 'coordenacao') setActiveRole('coordenacao');
    setAdminTab('data'); setActiveView('admin'); scrollTop();
  };

  const goToPresentationStep = (step: PresentationStep) => {
    setPresentationStep(step); setActiveRole('coordenacao'); setMobileMenuOpen(false); setQuickRecord({ open: false });
    setClassFocus('all'); setClassTab('grid'); setOpenRecordOnStudent(false); setReportStudentId('');
    if (step === 'inicio') { setClassFilter('ALL'); setSelectedStudentId(null); setActiveView('home'); }
    if (step === 'ficha') { setClassFilter('ALL'); setReturnView('home'); setSelectedStudentId('demo-student-1'); setActiveView('student'); }
    if (step === 'turma') { setClassFilter('ALL'); setSelectedStudentId(null); setActiveView('classes'); }
    if (step === 'conselho') { setClassFilter('2MIN1'); setSelectedStudentId(null); setActiveView('council'); }
    scrollTop();
  };
  const restartPresentation = () => {
    if (!window.confirm('Reiniciar a demonstração? Os registros de teste desta sessão serão descartados.')) return;
    setDataset(createPresentationDataset()); setWorkspaceEntries([]); setToastMessage(null);
    goToPresentationStep('inicio');
  };

  const canCreateRecords = getAllowedTimelineCategoriesForRole(activeRole).length > 0;
  const eventsOnly = activeRole === 'apoio_eventos';
  const view: ActiveView = eventsOnly ? 'dietary' : activeView === 'admin' && activeRole !== 'coordenacao' ? 'home' : activeView === 'dietary' ? 'home' : activeView;
  const selectedStudent = selectedStudentId ? viewDataset.students.find(s => s.id === selectedStudentId) ?? null : null;
  const classmates = useMemo(() => selectedStudent
    ? viewDataset.students.filter(s => s.classCode === selectedStudent.classCode).sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'))
    : [], [viewDataset.students, selectedStudent]);
  const recentStudents = recentIds.map(id => viewDataset.students.find(s => s.id === id)).filter((s): s is Student => Boolean(s));
  const saveNotice = dataMode === 'institutional' ? 'O registro é salvo na base compartilhada e aparece para toda a coordenação.' : isPrivate ? 'Depois de salvar o registro, use "Salvar alterações" para gravá-lo no cofre.' : privateLinkMode ? 'Nesta sessão por convite, o registro não é salvo ao encerrar.' : undefined;
  const workspaceAvailable = !eventsOnly;
  const quickStudent = quickRecord.studentId ? viewDataset.students.find(s => s.id === quickRecord.studentId) : undefined;
  const editingStudent = editingStudentId ? dataset.students.find(s => s.id === editingStudentId) : undefined;
  const registrationMode = authUser ? 'shared' : privateLinkMode ? 'invite' : isPrivate ? 'vault' : 'demo';

  const modePill = {
    demo: 'Demonstração · dados fictícios', presentation: 'Apresentação · dados fictícios', local: 'Base real · cofre local',
    invite: 'Base real · convite restrito', institutional: 'Base compartilhada · coordenação',
  }[dataMode];

  return (
    <div className="app-shell">
      <Sidebar activeView={view} onSelectView={selectView} activeRole={activeRole} onChangeRole={handleChangeRole}
        counts={sidebarCounts} studentName={view === 'student' ? selectedStudent?.fullName : undefined}
        privateMode={isPrivate} presentationMode={presentationMode} inviteMode={dataMode === 'invite'} authUser={authUser} authLoading={authLoading}
        onSignIn={() => undefined} canSignIn={false} onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} onOpenGuide={() => setGuideOpen(true)} />

      <div className="app-main">
        <header className="topbar no-print">
          <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Abrir menu lateral" className="icon-btn topbar-menu"><Menu size={20} aria-hidden="true" /></button>
          <p className="topbar-title">{VIEW_TITLES[view]}{view === 'student' && selectedStudent ? ' · ' + selectedStudent.fullName : ''}</p>
          <div className="topbar-actions">
            {!authUser && <button type="button" className="who-chip" onClick={() => setWhoOpen(true)}
              aria-label={me ? `Você está como ${me.name}. Trocar pessoa` : 'Quem está usando?'}>
              {me ? <span className="avatar avatar-sm" aria-hidden="true">{initials(me.name)}</span> : <UserRound size={16} aria-hidden="true" />}
              <span className="who-chip-text">{me ? me.name : 'Quem está usando?'}</span>
            </button>}
            <span className="mode-pill" data-mode={dataMode}>{modePill}</span>
            {shared && <SyncIndicator status={shared.status} />}
            {dataMode === 'local' && <>
              {dirty && <span role="status" className="dirty-flag">Alterações não salvas</span>}
              <button type="button" className="btn btn-primary btn-sm" disabled={vaultBusy || !dirty} onClick={() => void savePrivate()}><Save size={15} aria-hidden="true" /> Salvar alterações</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={vaultBusy} onClick={lockPrivate}><Lock size={15} aria-hidden="true" /> Bloquear base</button>
            </>}
            {dataMode === 'invite' && onCloseLink && <button type="button" className="btn btn-secondary btn-sm" onClick={onCloseLink}>Encerrar sessão privada</button>}
            {dataMode === 'demo' && vaultExists !== null && <button type="button" className="btn btn-secondary btn-sm" onClick={goToVault}>{vaultExists ? 'Desbloquear base real' : 'Usar base real'}</button>}
            {canCreateRecords && view !== 'home' && view !== 'student' && <button type="button" className="btn btn-primary btn-sm topbar-record" onClick={() => setQuickRecord({ open: true })}><Plus size={15} aria-hidden="true" /> <span className="btn-label">Novo registro</span></button>}
          </div>
        </header>

        {presentationMode && <PresentationGuide step={presentationStep} onStep={goToPresentationStep} onReset={restartPresentation} />}
        {vaultError && view !== 'admin' && <p role="alert" className="notice notice-danger no-print app-alert">{vaultError}</p>}

        <main className="app-content" id="conteudo">
          {view === 'dietary' && <DietaryView dataset={viewDataset} role={activeRole} />}

          {view === 'home' && <HomeView dataset={viewDataset} role={activeRole} today={today} mode={homeMode} coverage={coverage} target={contactTarget}
            currentUserName={currentUserName} canRecord={canCreateRecords} me={me} hasTeam={team.length > 0} scope={scope} onScope={setHomeScope}
            onChooseWho={() => setWhoOpen(true)} onManageTeam={canManageTeam && (dataMode === 'local' || dataMode === 'invite' || dataMode === 'institutional') ? openTeamAdmin : undefined}
            onOpenStudent={student => openStudent(student)} onOpenClass={(code, focus) => openClass(code, focus)}
            onOpenCouncil={() => selectView('council')} onOpenReports={() => selectView('reports')} onNewRecord={() => setQuickRecord({ open: true })}
            onResolve={record => handleResolveFollowUp(record.id)} canResolve={canResolve} onAssign={handleAssignFollowUp} canAssign={canAssign} />}

          {view === 'classes' && <ClassesView dataset={viewDataset} classFilter={classFilter} onClassFilterChange={code => { setClassFilter(code); }}
            role={activeRole} today={today} coverage={coverage} target={contactTarget} onTargetChange={setContactTarget} me={me}
            focus={classFocus} onFocusChange={setClassFocus} tab={classTab} onTabChange={setClassTab}
            canRecord={canCreateRecords} canRegister={canManageStudents} sourceMode={dataset.sourceMode}
            onOpenStudent={student => openStudent(student)} onRecord={student => setQuickRecord({ open: true, studentId: student.id })}
            onRegister={() => setRegistrationTab('manual')} onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
            records={workspaceAvailable ? <WorkspaceV2 key={classFilter + '-' + activeRole} privateMode={isPrivate} linkMode={privateLinkMode} shared={Boolean(shared)}
              students={scopedDataset.students} role={activeRole} entries={workspaceEntries} onChange={setWorkspaceEntries} /> : undefined} />}

          {view === 'student' && (selectedStudent
            ? <StudentPage key={selectedStudent.id + '-' + activeRole} student={selectedStudent} dataset={viewDataset} coverage={coverage.get(selectedStudent.id)}
              today={today} classmates={classmates} activeRole={activeRole} currentUserName={currentUserName} currentUserUid={currentUserUid} me={me} defaultOwner={defaultOwner}
              backLabel={BACK_LABELS[returnView] ?? 'Voltar'} openNewRecordInitially={openRecordOnStudent} saveNotice={saveNotice}
              workspace={workspaceAvailable ? { entries: workspaceEntries, onChange: setWorkspaceEntries, privateMode: isPrivate, linkMode: privateLinkMode, shared: Boolean(shared), students: viewDataset.students } : undefined}
              onBack={() => { if (returnView === 'student') setSelectedStudentId(null); setActiveView(returnView); scrollTop(); }}
              onNavigate={student => { setSelectedStudentId(student.id); setOpenRecordOnStudent(false); rememberRecent(student.id); scrollTop(); }}
              onCreateTimelineRecord={handleCreateTimelineRecord} onResolveFollowUp={handleResolveFollowUp}
              onReviewHistory={handleReviewHistory}
              onUpdateMilestoneStatus={handleUpdateMilestoneStatus} onUpdateSupportStatus={handleUpdateSupportStatus}
              onAuditSensitiveView={(stu, targetType, details) => appendAudit('CONSULTA_DADO_SENSIVEL', targetType, stu.id, details)}
              onOpenFamilyReport={openFamilyReport} onEditStudent={canManageStudents ? () => setEditingStudentId(selectedStudent.id) : undefined} />
            : <StudentPicker dataset={viewDataset} recent={recentStudents} onOpen={student => openStudent(student)}
              onRegister={canManageStudents ? () => setRegistrationTab('manual') : undefined} />)}

          {view === 'council' && <CouncilView dataset={viewDataset} classFilter={classFilter} onClassFilterChange={setClassFilter} role={activeRole} today={today} me={me}
            onOpenStudent={student => openStudent(student)} onConvokeSupport={handleConvokeSupport}
            onSaveCouncilDecision={handleSaveCouncilDecision} onResolveFollowUp={handleResolveFollowUp}
            onLogReportExport={(label, targetId) => appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)} />}

          {view === 'reports' && <ReportsView dataset={viewDataset} fullDataset={viewDataset} scope="ALL" role={activeRole} today={today}
            studentId={reportStudentId} onStudentChange={setReportStudentId}
            onLogReportExport={(label, targetId) => appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)} />}

          {view === 'admin' && <AdminView tab={adminTab} onTab={setAdminTab} dataMode={dataMode} dataset={viewDataset} role={activeRole}
            entries={workspaceEntries} roleLocked={isPrivate || Boolean(authUser) || authLoading}
            onAddStudents={tab => setRegistrationTab(tab)} onEditStudent={student => setEditingStudentId(student.id)} onOpenStudent={student => openStudent(student)}
            onCheck={handleDocumentCheck} onChangeRole={handleChangeRole} today={today} onReviewHistory={handleReviewHistory}
            team={dataset.team ?? []} meId={me?.id} onSaveTeam={handleSaveTeam} onChooseMe={handleChooseMember} myEmail={authEmail || undefined} shared={shared?.status}
            vault={{ exists: vaultExists, busy: vaultBusy, error: vaultError, dirty, onImport: (file, password) => void handlePrivateImport(file, password),
              onUnlock: password => void unlockPrivate(password), onDelete: () => void deletePrivate(), onSave: () => void savePrivate(), onLock: lockPrivate, onCloseInvite: onCloseLink }} />}
        </main>
      </div>

      {toastMessage && <div role="status" aria-live="polite" className="toast no-print">
        <span>{toastMessage}</span>
        <button type="button" className="icon-btn" aria-label="Fechar aviso" onClick={() => setToastMessage(null)}><X size={16} aria-hidden="true" /></button>
      </div>}

      <QuickRecordModal open={quickRecord.open} students={quickStudent ? viewDataset.students : (view === 'classes' ? scopedDataset : viewDataset).students.filter(s => s.status === 'ativo')}
        student={quickStudent} activeRole={activeRole} currentUserName={currentUserName} currentUserUid={currentUserUid} saveNotice={saveNotice}
        team={dataset.team} me={me} defaultOwner={defaultOwner}
        onClose={() => setQuickRecord({ open: false })} onCreateTimelineRecord={handleCreateTimelineRecord} />

      <TeamPicker open={whoOpen && !authUser} team={team} me={me} canManage={canManageTeam}
        onChoose={handleChooseMember} onClose={() => setWhoOpen(false)} onManage={openTeamAdmin} />
      <QuickGuide open={guideOpen} onClose={() => setGuideOpen(false)} role={activeRole} canManageTeam={canManageTeam}
        onGo={next => { setGuideOpen(false); if (next === 'team') openTeamAdmin(); else selectView(next); }} />

      <Dialog open={registrationTab !== null && canManageStudents} title="Cadastrar estudante" size="lg" onClose={() => setRegistrationTab(null)}
        description="Um por vez ou por planilha do modelo.">
        <StudentRegistration key={registrationTab ?? 'closed'} students={dataset.students} classFilter={classFilter} mode={registrationMode}
          initialTab={registrationTab ?? 'manual'} onRegister={handleStudentRegistration} onDone={() => setRegistrationTab(null)}
          onOpenStudent={id => { const student = dataset.students.find(s => s.id === id); setRegistrationTab(null); if (student) openStudent(student); }} />
      </Dialog>
      <Dialog open={Boolean(editingStudent) && canManageStudents} title="Editar cadastro" size="lg" onClose={() => setEditingStudentId(null)}
        description={editingStudent ? editingStudent.fullName : undefined}>
        {editingStudent && <StudentEditForm key={editingStudent.id} student={editingStudent} students={dataset.students} mode={registrationMode}
          onSave={(input, opened) => handleStudentUpdate(editingStudent.id, input, opened)} onCancel={() => setEditingStudentId(null)}
          onDelete={studentHasHistory(dataset, editingStudent.id, workspaceEntries) ? undefined : () => handleStudentRemove(editingStudent.id)} />}
      </Dialog>
    </div>
  );
}

/** Link de convite aberto agora (o portão apaga o fragmento logo ao abrir). */
const inviteRequested = privateLinkMode && typeof window !== 'undefined' && window.location.hash.startsWith('#acesso=');

export default function App() {
  const invite = privateLinkMode && (inviteRequested || !sharedConfigured);
  return (
    <ErrorBoundary>
      {invite ? <PrivateLinkGate>{(dataset, close) => <AppShell initialPrivateDataset={dataset} onCloseLink={close} />}</PrivateLinkGate>
        : sharedConfigured && !presentationMode ? <SharedGate>{session => <AppShell key={session.user.uid} shared={session} />}</SharedGate>
        : <AppShell />}
    </ErrorBoundary>
  );
}
