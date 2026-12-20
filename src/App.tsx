import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Lock, Menu, Plus, Save, UserRound, X } from 'lucide-react';
import { addStudentRows, canRegisterStudents, removeStudent, studentChanges, studentHasHistory, updateStudent, type StudentInput, type StudentRow } from './lib/studentRegistration';
import { privateLinkMode } from './lib/privateLink';
import { DOC_CHECK_MODULE, makeDocCheck, type DocCheckInput } from './lib/reconciliation';
import { makeCouncilEntry, type CouncilDecisionDraft } from './lib/councilDecision';
import { getTodayIso } from './lib/schoolDate';
import { projectWorkspace, workspaceId } from './lib/workspaceProjection';
import { auth, firebaseEnabled, fetchInstitutionalDataset, fetchInstitutionalPei, getStaffSession, persistMilestoneUpdate, persistSupportUpdate, persistTimelineRecord, signInWithGoogleStaff, signOutStaff } from './lib/firebase';
import { readPrivateBase } from './lib/privateImport';
import { hasPrivateVault, writePrivateVault, openPrivateVault, removePrivateVault } from './lib/privateVault';
import { scopeDataset } from './lib/classScope';
import { computeCoverage, DEFAULT_CONTACT_TARGET } from './lib/coverage';
import { countFollowUps, makeFollowUpRows } from './lib/followUps';
import { activeTeam, myFollowUps, readStoredMember, storeMember } from './lib/team';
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
import { InstitutionalExport } from './components/InstitutionalExport';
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

function AppShell({ initialPrivateDataset, onCloseLink }: { initialPrivateDataset?: HubDataset; onCloseLink?: () => void } = {}) {
  const [dataset, setDataset] = useState<HubDataset>(() => initialPrivateDataset ?? loadInitialDataset());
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

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const isPrivate = dataset.sourceMode === 'local';
  const [workspaceEntries, setWorkspaceEntries] = useState<WorkspaceEntry[]>([]);
  const [vaultExists, setVaultExists] = useState<boolean | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [sessionPassword, setSessionPassword] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState<{ dataset: HubDataset; entries: WorkspaceEntry[] } | null>(null);
  const dirty = !privateLinkMode && isPrivate && (dataset !== savedSnapshot?.dataset || workspaceEntries !== savedSnapshot?.entries);
  const dataMode: DataMode = authUser ? 'institutional' : privateLinkMode ? 'invite' : isPrivate ? 'local' : presentationMode ? 'presentation' : 'demo';
  const homeMode = dataMode === 'presentation' ? 'demo' : dataMode;
  const team = useMemo(() => authUser ? [] : activeTeam(dataset), [authUser, dataset]);
  const meId = chosenMember[dataMode] ?? (dataMode === 'presentation' || dataMode === 'institutional' ? '' : readStoredMember(dataMode));
  const me: TeamMember | undefined = team.find(m => m.id === meId);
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
  const currentUserName = authUser ? authUser.displayName || 'Equipe escolar' : me ? me.name : privateLinkMode ? 'Sessão por convite da coordenação' : isPrivate ? 'Sessão local (sem autenticação)' :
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

  const resetInstitutional = useCallback(() => {
    setAuthUser(null);
    setDataset(demoDataset());
    setActiveRole('coordenacao'); setActiveView('home'); setClassFilter('ALL');
    setWorkspaceEntries([]); setSelectedStudentId(null); setReportStudentId(''); setQuickRecord({ open: false });
  }, []);
  const handleSignIn = async () => {
    if (!firebaseEnabled || isPrivate || vaultBusy || authLoading) return;
    setAuthLoading(true);
    try {
      const user = await signInWithGoogleStaff();
      const { role } = await getStaffSession();
      const next = await fetchInstitutionalDataset();
      if (auth?.currentUser?.uid !== user.uid) throw new Error('Sessão mudou.');
      setDataset(next); setAuthUser(user); setActiveRole(role);
      resetNavigation(role === 'apoio_eventos' ? 'dietary' : 'home');
      setWorkspaceEntries([]); setVaultError('');
      showToast('Sessão institucional iniciada.');
    } catch {
      await signOutStaff().catch(() => undefined);
      showToast('Não foi possível validar a sessão institucional e carregar os registros.');
    } finally { setAuthLoading(false); }
  };
  useEffect(() => {
    if (!auth || !authUser) return;
    return onAuthStateChanged(auth, user => { if (user?.uid !== authUser.uid) resetInstitutional(); });
  }, [authUser, resetInstitutional]);
  const runInstitutionalWrite = async (write: () => Promise<void>) => {
    const uid = authUser?.uid;
    if (!uid || auth?.currentUser?.uid !== uid) return;
    try { await write(); } catch { showToast('O servidor não confirmou a gravação. Nenhuma alteração foi aplicada nesta tela.'); return; }
    try {
      const next = await fetchInstitutionalDataset();
      if (auth.currentUser?.uid === uid) setDataset(next);
      showToast('Gravação confirmada pelo servidor.');
    } catch { showToast('Gravação confirmada, mas o recarregamento falhou. Entre novamente para atualizar a tela.'); }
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
  const handleSignOut = () => { resetInstitutional(); void signOutStaff().catch(() => showToast('Dados ocultados, mas não foi possível confirmar a saída do Google.')); };

  const canManageStudents = canRegisterStudents(activeRole) && !authUser && !authLoading;
  const handleStudentRegistration = (rows: StudentRow[], source: 'manual' | 'batch'): RegisterResult => {
    if (!canManageStudents) return { error: 'Cadastro indisponível neste perfil.' };
    try {
      const next = addStudentRows(dataset, rows, source, activeRole);
      setDataset(next);
      appendAudit('CADASTRO_ESTUDANTES', 'student', 'registration', rows.length + ' cadastro(s) por ' + source);
      return { ids: next.students.slice(dataset.students.length).map(s => s.id) };
    } catch (err) { return { error: err instanceof Error ? err.message : 'Não foi possível cadastrar.' }; }
  };
  const handleStudentUpdate = (id: string, input: StudentInput): string | null => {
    if (!canManageStudents) return 'Edição indisponível neste perfil.';
    try {
      const before = dataset.students.find(s => s.id === id);
      const next = updateStudent(dataset, id, input, activeRole);
      const after = next.students.find(s => s.id === id);
      const changes = before && after ? studentChanges(before, after) : [];
      setEditingStudentId(null);
      if (!changes.length) { showToast('Nenhuma mudança no cadastro.'); return null; }
      setDataset(next);
      appendAudit('EDICAO_ESTUDANTE', 'student', id, 'Cadastro atualizado: ' + changes.join(', ') + '.');
      showToast(`Cadastro de ${after?.fullName ?? 'estudante'} atualizado (${changes.join(', ')}).${isPrivate ? ' Salve as alterações no cofre.' : ''}`);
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
      showToast(`Cadastro de ${student.fullName} excluído.${isPrivate ? ' Salve as alterações no cofre.' : ''}`);
    } catch (err) { showToast(err instanceof Error ? err.message : 'Não foi possível excluir.'); }
  };

  const handleCreateTimelineRecord = (input: Omit<TimelineRecord, 'id'>) => {
    const newId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: TimelineRecord = { id: newId, ...input };
    const student = dataset.students.find(s => s.id === input.studentId);
    if (authUser) { if (student) void runInstitutionalWrite(() => persistTimelineRecord(student, created)); return; }
    setDataset(prev => ({ ...prev, timelineRecords: [created, ...prev.timelineRecords] }));
    appendAudit('NOVO_REGISTRO_TIMELINE', 'timeline_record', newId,
      `Registro (${input.category}) adicionado para ${student?.fullName || input.studentId} [sigilo: ${input.visibilityLevel}].`);
    showToast(`Registro salvo${student ? ' para ' + student.fullName : ''}.${isPrivate ? ' Salve as alterações no cofre.' : ''}`);
  };

  const handleDocumentCheck = (input: DocCheckInput) => {
    if (authUser || authLoading || activeRole !== 'coordenacao') return;
    const link = dataset.legacyLinks.find(row => row.id === input.linkId);
    const student = dataset.students.find(row => row.id === link?.studentId);
    if (!link || !student) return;
    try {
      const entry = makeDocCheck(input, link, student.academicYear, getTodayIso());
      setWorkspaceEntries(prev => [...prev.filter(row => row.moduleId !== DOC_CHECK_MODULE || row.values.linkId !== link.id), ...(entry ? [entry] : [])]);
      appendAudit('RESULTADO_MANUAL_ACESSO', 'document_check', link.id, entry ? 'Resultado manual atualizado.' : 'Resultado manual removido.');
      showToast(isPrivate ? 'Resultado registrado. Salve as alterações no cofre.' : 'Resultado simulado, somente nesta sessão.');
    } catch { showToast('Não foi possível registrar este resultado.'); }
  };

  const handleSaveCouncilDecision = (draft: CouncilDecisionDraft, recordId?: string) => {
    if (authUser || authLoading || activeRole !== 'coordenacao') return 'Registro não permitido neste perfil.';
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
    if (authUser) {
      const row = dataset.timelineRecords.find(r => r.id === recordId);
      const student = dataset.students.find(s => s.id === row?.studentId);
      if (row && student) void runInstitutionalWrite(() => persistTimelineRecord(student, { ...row, followUpStatus: 'resolvido' }, false));
      return;
    }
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
  const canManageTeam = activeRole === 'coordenacao' && !authUser && !authLoading;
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
    setDataset(prev => ({ ...prev, team: next }));
    appendAudit('EQUIPE_ATUALIZADA', 'team', 'team', message.split('.')[0] + '.');
  };
  const canAssign = (record: TimelineRecord) => Boolean(me) && canResolve(record);
  const handleAssignFollowUp = (record: TimelineRecord) => {
    if (!me || authUser || !canAssign(record)) return;
    const entryId = workspaceId(record.id);
    if (entryId) {
      if (!workspaceEntries.some(e => e.id === entryId)) return;
      setWorkspaceEntries(prev => prev.map(e => e.id === entryId ? { ...e, values: { ...e.values, owner: me.name }, updatedAt: new Date().toISOString() } : e));
      appendAudit('ENCAMINHAMENTO_ASSUMIDO', 'workspace', entryId, `Próximo passo assumido por ${me.name}.`);
    } else {
      setDataset(prev => ({ ...prev, timelineRecords: prev.timelineRecords.map(r => r.id === record.id ? { ...r, followUpOwner: me.name } : r) }));
      appendAudit('ENCAMINHAMENTO_ASSUMIDO', 'timeline_record', record.id, `Próximo passo assumido por ${me.name}.`);
    }
    showToast(`Este próximo passo agora está com você.${isPrivate ? ' Salve as alterações no cofre.' : ''}`);
  };
  const defaultOwner = me?.name ?? (dataMode === 'local' || dataMode === 'invite' ? '' : currentUserName);

  const handleUpdateMilestoneStatus = (milestoneId: string, stageStatus: MilestoneStatus) => {
    if (authUser) {
      const row = dataset.milestones.find(r => r.id === milestoneId);
      const student = dataset.students.find(s => s.id === row?.studentId);
      if (row && student) void runInstitutionalWrite(() => persistMilestoneUpdate(student, { ...row, stageStatus }));
      return;
    }
    if (workspaceId(milestoneId)) { showToast('Edite esta etapa em Registros detalhados para manter os detalhes do projeto.'); return; }
    setDataset(prev => ({ ...prev, milestones: prev.milestones.map(m => m.id === milestoneId ? { ...m, stageStatus } : m) }));
    appendAudit('ATUALIZACAO_PROJETO', 'academic_milestone', milestoneId, `Etapa atualizada para "${MILESTONE_STATUS_LABELS[stageStatus]}".`);
    showToast(`Projeto atualizado para: ${MILESTONE_STATUS_LABELS[stageStatus]}`);
  };

  const handleUpdateSupportStatus = (planId: string, status: SupportStatus) => {
    if (authUser) {
      const row = dataset.supportPlans.find(r => r.id === planId);
      const student = dataset.students.find(s => s.id === row?.studentId);
      if (row && student) void runInstitutionalWrite(() => persistSupportUpdate(student, { ...row, status }));
      return;
    }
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
    if (authUser) {
      void runInstitutionalWrite(() => persistSupportUpdate(student, { id: newId, studentId: student.id, classCode: student.classCode, subject, status: 'convocado', attendanceRate: 0, hasPei: false }, true));
      return;
    }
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
  const saveNotice = isPrivate ? 'Depois de salvar o registro, use "Salvar alterações" para gravá-lo no cofre.' : privateLinkMode ? 'Nesta sessão por convite, o registro não é salvo ao encerrar.' : undefined;
  const workspaceAvailable = !authUser && !eventsOnly;
  const quickStudent = quickRecord.studentId ? viewDataset.students.find(s => s.id === quickRecord.studentId) : undefined;
  const editingStudent = editingStudentId ? dataset.students.find(s => s.id === editingStudentId) : undefined;
  const registrationMode = privateLinkMode ? 'invite' : isPrivate ? 'vault' : 'demo';

  const modePill = {
    demo: 'Demonstração · dados fictícios', presentation: 'Apresentação · dados fictícios', local: 'Base real · cofre local',
    invite: 'Base real · convite restrito', institutional: 'Sessão institucional',
  }[dataMode];

  return (
    <div className={`app-shell ${authUser ? 'institutional-shell' : ''}`}>
      <Sidebar activeView={view} onSelectView={selectView} activeRole={activeRole} onChangeRole={handleChangeRole}
        counts={sidebarCounts} studentName={view === 'student' ? selectedStudent?.fullName : undefined}
        privateMode={isPrivate} presentationMode={presentationMode} inviteMode={dataMode === 'invite'} authUser={authUser} authLoading={authLoading}
        onSignIn={() => void handleSignIn()} canSignIn={firebaseEnabled && !isPrivate && !vaultBusy} onSignOut={handleSignOut}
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
          {view === 'dietary' && (authUser ? <InstitutionalExport role={activeRole} students={dataset.students} /> : <DietaryView dataset={viewDataset} role={activeRole} />)}

          {view === 'home' && <HomeView dataset={viewDataset} role={activeRole} today={today} mode={homeMode} coverage={coverage} target={contactTarget}
            currentUserName={currentUserName} canRecord={canCreateRecords} me={me} hasTeam={team.length > 0} scope={scope} onScope={setHomeScope}
            onChooseWho={() => setWhoOpen(true)} onManageTeam={canManageTeam && (dataMode === 'local' || dataMode === 'invite') ? openTeamAdmin : undefined}
            onOpenStudent={student => openStudent(student)} onOpenClass={(code, focus) => openClass(code, focus)}
            onOpenCouncil={() => selectView('council')} onOpenReports={() => selectView('reports')} onNewRecord={() => setQuickRecord({ open: true })}
            onResolve={record => handleResolveFollowUp(record.id)} canResolve={canResolve} onAssign={handleAssignFollowUp} canAssign={canAssign} />}

          {view === 'classes' && <ClassesView dataset={viewDataset} classFilter={classFilter} onClassFilterChange={code => { setClassFilter(code); }}
            role={activeRole} today={today} coverage={coverage} target={contactTarget} onTargetChange={setContactTarget} me={me}
            focus={classFocus} onFocusChange={setClassFocus} tab={classTab} onTabChange={setClassTab}
            canRecord={canCreateRecords} canRegister={canManageStudents} sourceMode={dataset.sourceMode}
            onOpenStudent={student => openStudent(student)} onRecord={student => setQuickRecord({ open: true, studentId: student.id })}
            onRegister={() => setRegistrationTab('manual')} onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
            records={workspaceAvailable ? <WorkspaceV2 key={classFilter + '-' + activeRole} privateMode={isPrivate} linkMode={privateLinkMode}
              students={scopedDataset.students} role={activeRole} entries={workspaceEntries} onChange={setWorkspaceEntries} /> : undefined} />}

          {view === 'student' && (selectedStudent
            ? <StudentPage key={selectedStudent.id + '-' + activeRole} student={selectedStudent} dataset={viewDataset} coverage={coverage.get(selectedStudent.id)}
              today={today} classmates={classmates} activeRole={activeRole} currentUserName={currentUserName} currentUserUid={currentUserUid} me={me} defaultOwner={defaultOwner}
              backLabel={BACK_LABELS[returnView] ?? 'Voltar'} openNewRecordInitially={openRecordOnStudent} saveNotice={saveNotice}
              workspace={workspaceAvailable ? { entries: workspaceEntries, onChange: setWorkspaceEntries, privateMode: isPrivate, linkMode: privateLinkMode, students: viewDataset.students } : undefined}
              onBack={() => { if (returnView === 'student') setSelectedStudentId(null); setActiveView(returnView); scrollTop(); }}
              onNavigate={student => { setSelectedStudentId(student.id); setOpenRecordOnStudent(false); rememberRecent(student.id); scrollTop(); }}
              onCreateTimelineRecord={handleCreateTimelineRecord} onResolveFollowUp={handleResolveFollowUp}
              onUpdateMilestoneStatus={handleUpdateMilestoneStatus} onUpdateSupportStatus={handleUpdateSupportStatus}
              onRequestPei={authUser ? fetchInstitutionalPei : undefined}
              onAuditSensitiveView={(stu, targetType, details) => appendAudit('CONSULTA_DADO_SENSIVEL', targetType, stu.id, details)}
              onOpenFamilyReport={openFamilyReport} onEditStudent={canManageStudents ? () => setEditingStudentId(selectedStudent.id) : undefined} />
            : <StudentPicker dataset={viewDataset} recent={recentStudents} onOpen={student => openStudent(student)}
              onRegister={canManageStudents ? () => setRegistrationTab('manual') : undefined} />)}

          {view === 'council' && <CouncilView dataset={viewDataset} classFilter={classFilter} onClassFilterChange={setClassFilter} role={activeRole} today={today} me={me}
            institutional={Boolean(authUser)} onOpenStudent={student => openStudent(student)} onConvokeSupport={handleConvokeSupport}
            onSaveCouncilDecision={handleSaveCouncilDecision} onResolveFollowUp={handleResolveFollowUp}
            onLogReportExport={(label, targetId) => appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)} />}

          {view === 'reports' && <ReportsView dataset={viewDataset} fullDataset={viewDataset} scope="ALL" role={activeRole} today={today}
            institutional={Boolean(authUser)} studentId={reportStudentId} onStudentChange={setReportStudentId}
            onLogReportExport={(label, targetId) => appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)} />}

          {view === 'admin' && <AdminView tab={adminTab} onTab={setAdminTab} dataMode={dataMode} dataset={viewDataset} role={activeRole}
            entries={workspaceEntries} roleLocked={isPrivate || Boolean(authUser) || authLoading}
            onAddStudents={tab => setRegistrationTab(tab)} onEditStudent={student => setEditingStudentId(student.id)} onOpenStudent={student => openStudent(student)}
            onCheck={handleDocumentCheck} onChangeRole={handleChangeRole}
            team={dataset.team ?? []} meId={me?.id} onSaveTeam={handleSaveTeam} onChooseMe={handleChooseMember}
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
          onSave={input => handleStudentUpdate(editingStudent.id, input)} onCancel={() => setEditingStudentId(null)}
          onDelete={studentHasHistory(dataset, editingStudent.id, workspaceEntries) ? undefined : () => handleStudentRemove(editingStudent.id)} />}
      </Dialog>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      {privateLinkMode ? <PrivateLinkGate>{(dataset, close) => <AppShell initialPrivateDataset={dataset} onCloseLink={close} />}</PrivateLinkGate> : <AppShell />}
    </ErrorBoundary>
  );
}
