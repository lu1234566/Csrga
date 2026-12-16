import { StudentRegistration } from './components/StudentRegistration';
import { addStudentRows, type StudentRow } from './lib/studentRegistration';
import { privateLinkMode } from './lib/privateLink';
import { PrivateLinkGate } from './components/PrivateLinkGate';
import { DOC_CHECK_MODULE, makeDocCheck, type DocCheckInput } from './lib/reconciliation';
import { makeCouncilEntry, type CouncilDecisionDraft } from './lib/councilDecision';
import { InstitutionalExport } from './components/InstitutionalExport';
import { getTodayIso } from './lib/schoolDate';
import { projectWorkspace, workspaceId } from './lib/workspaceProjection';
import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, firebaseEnabled, fetchInstitutionalDataset, fetchInstitutionalPei, getStaffSession, persistMilestoneUpdate, persistSupportUpdate, persistTimelineRecord, registerInstitutionalStudents, signInWithGoogleStaff, signOutStaff } from './lib/firebase';
import { WorkspaceV2, type WorkspaceEntry } from './components/WorkspaceV2';
import { readPrivateBase } from './lib/privateImport';
import { hasPrivateVault, writePrivateVault, openPrivateVault, removePrivateVault } from './lib/privateVault';
import { Home, Menu, Plus } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { ClassHome } from './components/ClassHome';
import { scopeDataset } from './lib/classScope';
import { OrientationNotebook } from './components/OrientationNotebook';
import { DashboardView } from './components/DashboardView';
import { StudentDrawer360 } from './components/StudentDrawer360';
import { KanbanView } from './components/KanbanView';
import { RadarReportsView } from './components/RadarReportsView';
import { GovernanceEtlView } from './components/GovernanceEtlView';
import { QuickRecordModal } from './components/QuickRecordModal';
import { PresentationGuide, type PresentationStep } from './components/PresentationGuide';
import { createPresentationDataset } from './data/presentation';
import { presentationMode } from './lib/presentationMode';
import { generateSeedDataset2026 } from './data/seed2026';
import {
  computeKpis,
  getAllowedTimelineCategoriesForRole,
  MILESTONE_STATUS_LABELS,
  ROLE_LABELS,
  SUPPORT_STATUS_LABELS,
} from './lib/pedagogicalLogic';
import type {
  ActiveView,
  AuditLog,
  ClassCode,
  HubDataset,
  MilestoneStatus,
  StaffRole,
  Student,
  SupportStatus,
  TimelineRecord,
} from './types/pedagogical';


const VIEW_BREADCRUMBS: Record<ActiveView, string> = {
  home: 'Início',
  reports: 'Relatórios',
  dashboard: 'Estudantes e acompanhamento',
  kanban: 'Central de Projetos (Kanban)',
  radar: 'Radar pedagógico',
  governance: 'Governança LGPD & Saneamento ETL',
  workspace: 'Gestão pedagógica / V2',
};

function nowFormatted(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function loadInitialDataset(): HubDataset { return presentationMode ? createPresentationDataset() : generateSeedDataset2026(); }

function AppShell({initialPrivateDataset,onCloseLink}:{initialPrivateDataset?:HubDataset;onCloseLink?:()=>void}={}) {
  const [dataset, setDataset] = useState<HubDataset>(() => initialPrivateDataset??loadInitialDataset());
  const [presentationStep,setPresentationStep] = useState<PresentationStep | null>('caderno');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>(presentationMode?'dashboard':'home');
  const [activeRole, setActiveRole] = useState<StaffRole>('coordenacao');
  const [classFilter, setClassFilter] = useState<ClassCode | 'ALL'>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [drawerOpenNewRecord, setDrawerOpenNewRecord] = useState(false);
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [authUser,setAuthUser] = useState<User|null>(null);
  const [authLoading,setAuthLoading] = useState(false);
  const isPrivate = dataset.sourceMode === 'local';
  const [workspaceEntries, setWorkspaceEntries] = useState<WorkspaceEntry[]>([]);
  const [vaultExists,setVaultExists] = useState<boolean|null>(null);
  const [vaultPassword,setVaultPassword] = useState('');
  const [vaultConfirmation,setVaultConfirmation] = useState('');
  const [pendingFile,setPendingFile] = useState<File|null>(null);
  const [vaultBusy,setVaultBusy] = useState(false);
  const [vaultError,setVaultError] = useState('');
  const [sessionPassword,setSessionPassword] = useState('');

  const [savedSnapshot, setSavedSnapshot] = useState<{dataset:HubDataset;entries:WorkspaceEntry[]} | null>(null);
  const dirty = !privateLinkMode && isPrivate && (dataset !== savedSnapshot?.dataset || workspaceEntries !== savedSnapshot?.entries);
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
  const viewDataset = React.useMemo(() => projectWorkspace(dataset, workspaceEntries, activeRole),
    [dataset, workspaceEntries, activeRole]);

  const scopedDataset = React.useMemo(() => scopeDataset(viewDataset, classFilter), [viewDataset, classFilter]);
  const sidebarCounts = React.useMemo(() => {
    const countsDataset=activeView==='home'||activeView==='governance'?viewDataset:scopedDataset;
    const kpis = computeKpis(countsDataset, 'ALL', activeRole, getTodayIso());
    const studentsWithSupport = new Set(countsDataset.supportPlans.filter(p=>p.status!=='concluido').map((p) => p.studentId));
    const councilNoSupport = countsDataset.students.filter(
      (s) => s.councilAlert && !studentsWithSupport.has(s.id)
    ).length;
    return {
      totalStudents: kpis.totalStudents,
      projectsAttention: kpis.projectsAtRiskOrUnthemed,
      radarPending: kpis.overdueFollowUps + councilNoSupport,
    };
  }, [viewDataset, scopedDataset, activeRole, activeView]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Private base is encrypted at rest locally and decrypted only for the active session. Never send student data to the cloud or a role simulator.
  const currentUserName = privateLinkMode ? 'Sessão de apresentação da coordenação' : authUser ? authUser.displayName || 'Equipe escolar' : isPrivate ? 'Sessão local (sem autenticação)' :
    (activeRole === 'coordenacao'
      ? 'Coord. Patrícia Duarte'
      : activeRole === 'mentor'
        ? 'Prof. Henrique Bastos'
        : activeRole === 'professor'
          ? 'Profa. Carla Rezende'
          : 'Equipe de Eventos');

  const currentUserUid = authUser?.uid ?? `local_${activeRole}`;

  const appendAudit = useCallback(
    (action: string, targetType: string, targetId: string, details: string) => {
      const entry: AuditLog = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        actorUid: currentUserUid,
        actorName: currentUserName,
        actorRole: activeRole,
        action,
        targetType,
        targetId,
        details,
        timestamp: nowFormatted(),
      };
      setDataset((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs],
      }));

    },
    [activeRole, currentUserName, currentUserUid]
  );

  const handleChangeRole = (role: StaffRole) => {
    if (isPrivate || authUser || authLoading) return;
    setActiveRole(role);
    setSelectedStudentId(null); setDrawerOpenNewRecord(false); setQuickModalOpen(false); setReportStudentId(null);
    setClassFilter('ALL');
    if (!presentationMode && role !== 'apoio_eventos') { setActiveView('home'); setDirectoryOpen(false); }
    if (presentationMode) setPresentationStep(null);
    if (presentationMode && role !== 'coordenacao' && activeView === 'governance') setActiveView('dashboard');
    if (role === 'apoio_eventos') {
      setSelectedStudentId(null);
      setDrawerOpenNewRecord(false);
      setQuickModalOpen(false);
      if (activeView !== 'dashboard') {
        setActiveView('dashboard');
      }
    }
    showToast(`Visão alterada para: ${ROLE_LABELS[role]}`);
  };

  const resetInstitutional = useCallback(() => {
    setAuthUser(null);
    setDataset(generateSeedDataset2026());
    setActiveRole('coordenacao'); setActiveView('home'); setClassFilter('ALL');
    setWorkspaceEntries([]); setSelectedStudentId(null); setReportStudentId(null); setQuickModalOpen(false);
  }, []);
  const handleSignIn = async () => {
    if (!firebaseEnabled || isPrivate || vaultBusy || authLoading) return;
    setAuthLoading(true);
    try {
      const user = await signInWithGoogleStaff();
      const {role} = await getStaffSession();
      const next = await fetchInstitutionalDataset();
      if (auth?.currentUser?.uid !== user.uid) throw new Error('Sessão mudou.');
      setDataset(next); setAuthUser(user); setActiveRole(role); setActiveView(role==='apoio_eventos'?'dashboard':'home');
      setClassFilter('ALL'); setSelectedStudentId(null); setReportStudentId(null); setQuickModalOpen(false);
      setWorkspaceEntries([]);setPendingFile(null);setVaultPassword('');setVaultConfirmation('');setVaultError('');
      showToast('Sessão institucional iniciada.');
    } catch {
      await signOutStaff().catch(()=>undefined);
      showToast('Não foi possível validar a sessão institucional e carregar os registros.');
    } finally {setAuthLoading(false);}
  };
  useEffect(() => {
    if(!auth||!authUser)return;
    return onAuthStateChanged(auth,user=>{
      if(user?.uid!==authUser.uid) resetInstitutional();
    });
  },[authUser,resetInstitutional]);
  const runInstitutionalWrite = async (write:()=>Promise<void>) => {
    const uid = authUser?.uid;
    if (!uid || auth?.currentUser?.uid!==uid) return;
    try {
      await write();
    } catch {
      showToast('O servidor não confirmou a gravação. Nenhuma alteração foi aplicada nesta tela.');
      return;
    }
    try {
      const next = await fetchInstitutionalDataset();
      if (auth.currentUser?.uid===uid) setDataset(next);
      showToast('Gravação confirmada pelo servidor.');
    } catch {showToast('Gravação confirmada, mas o recarregamento falhou. Entre novamente para atualizar a tela.');}
  };
  const activatePrivate = (imported:HubDataset, entries:WorkspaceEntry[], password:string) => {
    setDirectoryOpen(false); setDataset(imported); setActiveRole('coordenacao'); setActiveView('home'); setClassFilter('ALL'); setSelectedStudentId(null); setQuickModalOpen(false); setReportStudentId(null); setWorkspaceEntries(entries);
    setSavedSnapshot({dataset:imported,entries}); setSessionPassword(password); setVaultPassword(''); setVaultConfirmation(''); setPendingFile(null); setVaultError('');
  };
  const handlePrivateImport = async () => {
    if(!pendingFile||vaultBusy||vaultExists!==false||authUser||authLoading)return;
    if(vaultPassword.length<12||vaultPassword!==vaultConfirmation){setVaultError('Use uma senha de pelo menos 12 caracteres e confirme-a.');return;}
    setVaultBusy(true);setVaultError('');
    try {
      if(await hasPrivateVault())throw new Error('Já existe uma base salva. Desbloqueie-a ou remova-a antes de importar outra.');
      const imported=await readPrivateBase(pendingFile);
      await writePrivateVault({dataset:imported,entries:[]},vaultPassword,true);
      setVaultExists(true);activatePrivate(imported,[],vaultPassword);
      showToast(`${imported.students.length} cadastros reais carregados e base cifrada salva neste navegador.`);
    } catch(e){setVaultError(e instanceof Error?e.message:'Falha ao salvar a base.');}finally{setVaultBusy(false);}
  };
  const unlockPrivate = async () => {
    if(vaultBusy||authUser||authLoading)return;
    setVaultBusy(true);setVaultError('');
    try { const snapshot=await openPrivateVault(vaultPassword);activatePrivate(snapshot.dataset,snapshot.entries,vaultPassword);showToast('Base real desbloqueada.');}
    catch(e){setVaultError(e instanceof Error?e.message:'Falha ao abrir o cofre.');}finally{setVaultBusy(false);}
  };
  const savePrivate = async () => {
    if(!isPrivate||vaultBusy||!sessionPassword)return;
    setVaultBusy(true);setVaultError('');
    try { const snapshot={dataset,entries:workspaceEntries}; await writePrivateVault(snapshot,sessionPassword);setSavedSnapshot(snapshot);showToast('Base e registros salvos no cofre local.');}
    catch(e){setVaultError(e instanceof Error?e.message:'Falha ao salvar.');}finally{setVaultBusy(false);}
  };
  const clearPrivateBase = () => {
    if (dirty && !window.confirm('Bloquear a base local? Alterações desde o último salvamento serão perdidas.')) return;
    setSavedSnapshot(null); setDataset(generateSeedDataset2026()); setWorkspaceEntries([]); setSelectedStudentId(null); setQuickModalOpen(false); setReportStudentId(null); setActiveView('home'); setClassFilter('ALL');setSessionPassword('');setVaultPassword('');setVaultConfirmation('');setVaultError('');
  };
  const deletePrivate = async () => {
    if(!window.confirm('Remover a cópia local cifrada e todos os registros nela salvos? Mantenha seu arquivo original.'))return;
    try{await removePrivateVault();setVaultExists(false);setVaultPassword('');setVaultConfirmation('');setVaultError('');setPendingFile(null);}
    catch(e){setVaultError('Não foi possível remover o cofre local.');}
  };
  const handleSignOut = () => { resetInstitutional(); void signOutStaff().catch(()=>showToast('Dados ocultados, mas não foi possível confirmar a saída do Google.')); };


  const registrationRequest = React.useRef<{ uid:string; key:string; id:string } | null>(null);
  const refreshInstitutionalRoster = async (uid:string) => {
    try {
      const fresh = await fetchInstitutionalDataset();
      if (auth?.currentUser?.uid!==uid) return false;
      setDataset(fresh);
      return true;
    } catch { return false; }
  };
  const handleStudentRegistration = async (rows:StudentRow[],source:'manual'|'batch'):Promise<string|null> => {
    if(authLoading||activeRole!=='coordenacao')return 'Cadastro indisponível neste perfil.';
    if(authUser){
      const uid=authUser.uid;
      if(auth?.currentUser?.uid!==uid||privateLinkMode)return 'Entre novamente com a conta institucional.';
      const key=JSON.stringify({rows,source});
      if(registrationRequest.current?.uid!==uid||registrationRequest.current?.key!==key){
        registrationRequest.current={uid,key,id:crypto.randomUUID()};
      }
      try {
        await registerInstitutionalStudents(rows,source,registrationRequest.current.id);
      } catch (problem) {
        const code=(problem as {code?:string})?.code;
        if(code==='functions/already-exists'){
          await refreshInstitutionalRoster(uid);
          return 'Cadastro duplicado. Confira a lista atualizada antes de tentar de novo.';
        }
        if(code==='functions/permission-denied'||code==='functions/unauthenticated')return 'Sua conta não tem permissão institucional de cadastro.';
        if(code==='functions/invalid-argument'||code==='functions/resource-exhausted')return 'O servidor recusou os dados ou atingiu o limite. Nenhum cadastro foi gravado.';
        return 'O servidor não confirmou o resultado. Mantenha os mesmos dados e tente novamente para recuperar a confirmação.';
      }
      registrationRequest.current=null;
      if(!(await refreshInstitutionalRoster(uid)))showToast('Cadastro confirmado no servidor; atualize a lista para visualizá-lo.');
      return null;
    }
    try {
      const next=addStudentRows(dataset,rows,source,activeRole);
      setDataset(next);
      appendAudit('CADASTRO_ESTUDANTES','student','registration',rows.length+' cadastro(s) por '+source);
      setClassFilter('ALL');setSelectedStudentId(null);
      return null;
    } catch(err){return err instanceof Error?err.message:'Não foi possível cadastrar.';}
  };

  const handleCreateTimelineRecord = (input: Omit<TimelineRecord, 'id'>) => {
    const newId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: TimelineRecord = { id: newId, ...input };
    const student = dataset.students.find((s) => s.id === input.studentId);
    if (authUser) { if (student) void runInstitutionalWrite(()=>persistTimelineRecord(student,created)); return; }

    setDataset((prev) => ({
      ...prev,
      timelineRecords: [created, ...prev.timelineRecords],
    }));



    appendAudit(
      'NOVO_REGISTRO_TIMELINE',
      'timeline_record',
      newId,
      `Registro (${input.category}) adicionado para ${student?.fullName || input.studentId} [sigilo: ${input.visibilityLevel}].`
    );
    showToast('Registro salvo na linha do tempo.');
  };

  const handleDocumentCheck = (input:DocCheckInput) => {
    if(authUser||authLoading||activeRole!=='coordenacao')return;
    const link=dataset.legacyLinks.find(row=>row.id===input.linkId);
    const student=dataset.students.find(row=>row.id===link?.studentId);
    if(!link||!student)return;
    try {
      const entry=makeDocCheck(input,link,student.academicYear,getTodayIso());
      setWorkspaceEntries(prev=>[...prev.filter(row=>row.moduleId!==DOC_CHECK_MODULE||row.values.linkId!==link.id),...(entry?[entry]:[])]);
      appendAudit('RESULTADO_MANUAL_ACESSO','document_check',link.id,entry?'Resultado manual atualizado.':'Resultado manual removido.');
      showToast(isPrivate?'Resultado registrado. Salve as alterações no cofre.':'Resultado simulado, somente nesta sessão.');
    } catch {showToast('Não foi possível registrar este resultado.');}
  };

  const handleSaveCouncilDecision = (draft:CouncilDecisionDraft,recordId?:string) => {
    if(authUser||authLoading||activeRole!=='coordenacao') return 'Registro não permitido neste perfil.';
    const student=viewDataset.students.find(s=>s.id===draft.studentId);
    const id=recordId ? workspaceId(recordId) : undefined;
    const existing=id ? workspaceEntries.find(e=>e.id===id) : undefined;
    if(!student||student.status!=='ativo'||(recordId&&!existing)|| (existing&&existing.year!==student.academicYear)) return 'Estudante ou decisão indisponível.';
    try {
      const entry=makeCouncilEntry(draft,{id:existing?.id??crypto.randomUUID(),year:student.academicYear,author:currentUserName,existing});
      setWorkspaceEntries(prev=>existing?prev.map(e=>e.id===entry.id?entry:e):[...prev,entry]);
      appendAudit(existing?'DECISAO_CONSELHO_EDITADA':'DECISAO_CONSELHO_CRIADA','workspace',entry.id,'Decisão pedagógica de conselho.');
      showToast(existing?'Decisão atualizada no Caderno e na pauta.':'Decisão registrada no Caderno e na pauta.');
    } catch(error) {return error instanceof Error?error.message:'Não foi possível registrar a decisão.';}
  };

  const handleResolveFollowUp = (recordId: string) => {
    if (authUser) {
      const row=dataset.timelineRecords.find(r=>r.id===recordId);
      const student=dataset.students.find(s=>s.id===row?.studentId);
      if (row&&student) void runInstitutionalWrite(()=>persistTimelineRecord(student,{...row,followUpStatus:'resolvido'},false));
      return;
    }
    const entryId = workspaceId(recordId);
    if (entryId) {
      const entry=workspaceEntries.find(e=>e.id===entryId);
      if(!entry || entry.status==='Encerrado' || (entry.values.councilActionVersion==='1'&&activeRole!=='coordenacao'))return;
      setWorkspaceEntries(prev=>prev.map(e=>e.id===entryId?{...e,status:e.moduleId==='council'?'Encerrado':'Resolvido',updatedAt:new Date().toISOString()}:e));
      appendAudit('ENCAMINHAMENTO_RESOLVIDO','workspace',entryId,'Encaminhamento marcado como resolvido.');
      showToast('Encaminhamento marcado como resolvido.');
      return;
    }
    setDataset((prev) => ({
      ...prev,
      timelineRecords: prev.timelineRecords.map((r) =>
        r.id === recordId ? { ...r, followUpStatus: 'resolvido' } : r
      ),
    }));
    appendAudit(
      'ENCAMINHAMENTO_RESOLVIDO',
      'timeline_record',
      recordId,
      'Encaminhamento marcado como resolvido.'
    );
    showToast('Encaminhamento marcado como resolvido.');
  };

  const handleUpdateMilestoneStatus = (milestoneId: string, stageStatus: MilestoneStatus) => {
    if (authUser) {
      const row=dataset.milestones.find(r=>r.id===milestoneId);
      const student=dataset.students.find(s=>s.id===row?.studentId);
      if (row&&student) void runInstitutionalWrite(()=>persistMilestoneUpdate(student,{...row,stageStatus}));
      return;
    }
    if (workspaceId(milestoneId)) {
      showToast('Edite esta etapa em Gestão V2 para manter os detalhes do projeto.');
      return;
    }

    setDataset((prev) => {
      const nextMilestones = prev.milestones.map((m) => {
        if (m.id === milestoneId) {
          return {...m,stageStatus};
        }
        return m;
      });
      return { ...prev, milestones: nextMilestones };
    });



    appendAudit(
      'ATUALIZACAO_PROJETO',
      'academic_milestone',
      milestoneId,
      `Etapa atualizada para "${MILESTONE_STATUS_LABELS[stageStatus]}".`
    );
    showToast(`Projeto atualizado para: ${MILESTONE_STATUS_LABELS[stageStatus]}`);
  };

  const handleUpdateSupportStatus = (planId: string, status: SupportStatus) => {
    if (authUser) {
      const row=dataset.supportPlans.find(r=>r.id===planId);
      const student=dataset.students.find(s=>s.id===row?.studentId);
      if (row&&student) void runInstitutionalWrite(()=>persistSupportUpdate(student,{...row,status}));
      return;
    }
    const entryId=workspaceId(planId);
    if(entryId){
      if(status==='nao_frequenta'){showToast('Registre a ausência em Sessões e frequência.');return;}
      setWorkspaceEntries(prev=>prev.map(e=>e.id===entryId?{...e,status:status==='concluido'?'Encerrado':status==='voluntario'?'Voluntário':'Convocado',updatedAt:new Date().toISOString()}:e));
      appendAudit('ATUALIZACAO_APOIO','workspace',entryId,'Status do apoio atualizado.');
      return;
    }

    setDataset((prev) => {
      const nextPlans = prev.supportPlans.map((p) => {
        if (p.id === planId) {
          return {...p,status};
        }
        return p;
      });
      return { ...prev, supportPlans: nextPlans };
    });



    appendAudit(
      'ATUALIZACAO_APOIO',
      'support_plan',
      planId,
      `Status do apoio atualizado para "${SUPPORT_STATUS_LABELS[status]}".`
    );
    showToast(`Apoio atualizado: ${SUPPORT_STATUS_LABELS[status]}`);
  };

  const handleConvokeSupport = (student: Student, subject: string) => {
    const newId = crypto.randomUUID();
    if (authUser) {
      void runInstitutionalWrite(()=>persistSupportUpdate(student,{id:newId,studentId:student.id,classCode:student.classCode,subject,status:'convocado',attendanceRate:0,hasPei:false},true));
      return;
    }
    setWorkspaceEntries(prev=>[...prev,{
      id:newId,moduleId:'support',studentId:student.id,year:student.academicYear,
      title:`Apoio em ${subject}`,status:'Convocado',updatedAt:new Date().toISOString(),
      values:{subject,owner:currentUserName,reason:'Acompanhamento indicado pelo Conselho de Classe.',family:'Não informado'},
    }]);

    appendAudit(
      'CONVOCACAO_APOIO',
      'support_plan',
      newId,
      `${student.fullName} convocado(a) para apoio de ${subject} via Radar Pedagógico.`
    );
    showToast(`${student.fullName} convocado(a) para apoio em ${subject}.`);
  };

  const selectedStudent = selectedStudentId
    ? viewDataset.students.find((s) => s.id === selectedStudentId) || null
    : null;

  const goToPresentationStep = (step: PresentationStep) => {
    setPresentationStep(step); setClassFilter('ALL'); setDirectoryOpen(false); setActiveRole('coordenacao');
    setSelectedStudentId(step==='ficha' ? 'demo-student-1' : null);
    setDrawerOpenNewRecord(false); setQuickModalOpen(false); setMobileMenuOpen(false);
    setReportStudentId(null);
    setActiveView(step==='radar'||step==='conselho' ? 'radar' : 'dashboard');
  };
  const restartPresentation = () => {
    if (!window.confirm('Reiniciar a demonstração? Os registros de teste desta sessão serão descartados.')) return;
    setDataset(createPresentationDataset()); setWorkspaceEntries([]); setClassFilter('ALL'); setToastMessage(null);
    goToPresentationStep('caderno');
  };

  const canCreateRecords = getAllowedTimelineCategoriesForRole(activeRole).length > 0;

  return (
    <div className={`mentoria-shell min-h-screen flex text-slate-900 ${authUser?'institutional-shell':''}`}>
      <Sidebar
        activeView={activeView}
        onSelectView={(view)=>{if(view==='home')setClassFilter('ALL');setDirectoryOpen(view==='dashboard'&&!presentationMode);setActiveView(view);setReportStudentId(null);if(presentationMode)setPresentationStep(null);}}
        activeRole={activeRole}
        onChangeRole={handleChangeRole}
        counts={sidebarCounts}
        privateMode={isPrivate}
        presentationMode={presentationMode}
        authUser={authUser}
        authLoading={authLoading}
        onSignIn={()=>void handleSignIn()}
        canSignIn={firebaseEnabled && !isPrivate && !vaultBusy}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="mentoria-top h-16 border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu lateral"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">
                {VIEW_BREADCRUMBS[activeView]}{activeView==='dashboard'&&directoryOpen?' · Lista de estudantes':''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              {ROLE_LABELS[activeRole]}
            </span>

            {canCreateRecords && activeView!=='home' && (
              <button
                type="button"
                onClick={() => setQuickModalOpen(true)}
                className="mentoria-top-action inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo Registro
              </button>
            )}
          </div>
        </header>

        {presentationMode && <PresentationGuide step={presentationStep} onStep={goToPresentationStep} onReset={restartPresentation}/>}
        {privateLinkMode && <section className="vault-shelf no-print px-4 sm:px-6 py-2 text-xs flex flex-wrap items-center gap-3">
          <span className="flex-1 font-medium">Base real • convite restrito • alterações apenas nesta sessão, sem sincronização nem salvamento.</span>
          <button className="rounded border border-amber-500 px-3 py-2" type="button" onClick={onCloseLink}>Encerrar sessão privada</button>
        </section>}
        {!privateLinkMode && !presentationMode && !authUser && <section className="vault-shelf no-print px-4 sm:px-6 py-2 text-xs space-y-3">
          <div className="flex flex-wrap items-center gap-3"><span className="flex-1">{isPrivate?'Base real desbloqueada • Cofre local neste navegador. Salve as alterações antes de fechar. Sem sincronização ou autenticação institucional.':vaultExists?'Base real salva neste navegador. Digite a senha para abrir os dados.':'Demonstração · somente dados fictícios'}</span>
          {isPrivate&&<><button type="button" disabled={vaultBusy||!dirty} className="rounded bg-blue-700 text-white px-3 py-2" onClick={()=>void savePrivate()}>Salvar alterações</button><button type="button" disabled={vaultBusy} className="rounded border border-amber-500 px-3 py-2" onClick={clearPrivateBase}>Bloquear base</button></>}
          </div>
          {dirty&&<p role="status" className="font-semibold">Alterações não salvas</p>}
          {!isPrivate&&<details className="vault-controls"><summary>{vaultExists?'Desbloquear cofre local':'Opções do cofre local'}</summary>
          {!authLoading&&vaultExists!==null&&<form onSubmit={e=>{e.preventDefault();void(vaultExists?unlockPrivate():handlePrivateImport());}} className="flex flex-wrap items-end gap-2">
            {!vaultExists&&<label className="flex flex-col gap-1">Base real (JSON)<input type="file" accept=".json,application/json" required onChange={e=>setPendingFile(e.target.files?.[0]??null)} className="max-w-xs"/></label>}
            <label className="flex flex-col gap-1">Senha do cofre<input type="password" required minLength={vaultExists?1:12} autoComplete={vaultExists?'current-password':'new-password'} value={vaultPassword} onChange={e=>setVaultPassword(e.target.value)} className="rounded border px-2 py-2 bg-white"/></label>
            {!vaultExists&&<label className="flex flex-col gap-1">Confirmar senha<input type="password" required minLength={12} autoComplete="new-password" value={vaultConfirmation} onChange={e=>setVaultConfirmation(e.target.value)} className="rounded border px-2 py-2 bg-white"/></label>}
            <button type="submit" disabled={vaultBusy} className="rounded bg-blue-700 text-white px-3 py-2 font-medium disabled:opacity-50">{vaultBusy?'Processando...':vaultExists?'Desbloquear base real':'Importar e salvar base real'}</button>
            {vaultExists&&<button type="button" disabled={vaultBusy} className="underline px-2 py-2" onClick={()=>void deletePrivate()}>Remover cópia local</button>}
          </form>}
          <p>Use senha forte e guarde-a em local seguro. O cofre não é sincronizado; limpar os dados do site pode apagá-lo. Não envie o JSON ao chat do AI Studio.</p></details>}
          {vaultError&&<p role="alert" className="text-red-800">{vaultError}</p>}
        </section>}
        {authUser && <p className="px-6 py-2 text-xs bg-blue-50 no-print">Sessão institucional · cofre e Gestão V2 ficam separados. Sinalizações sensíveis não são incluídas nos indicadores gerais.</p>}
        {/* Inline Feedback Banner */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="bg-slate-900 text-white px-6 py-2.5 text-xs font-medium flex items-center justify-between no-print"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-300 hover:text-white ml-4"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeView==='home' && activeRole!=='apoio_eventos' && <ClassHome dataset={viewDataset}
            onClass={code=>{setClassFilter(code);setDirectoryOpen(true);setActiveView('dashboard');}}
            onStudent={student=>{setClassFilter(student.classCode);setDirectoryOpen(true);setActiveView('dashboard');setSelectedStudentId(student.id);setDrawerOpenNewRecord(false);}}
            onNotebook={()=>{setClassFilter('ALL');setDirectoryOpen(false);setActiveView('dashboard');}}
            onReports={()=>{setClassFilter('ALL');setReportStudentId(null);setActiveView('reports');}}/>}
          {activeView!=='home'&&activeView!=='governance'&&activeRole!=='apoio_eventos'&&!presentationMode&&<div className="class-context no-print">
            <button type="button" onClick={()=>{setClassFilter('ALL');setActiveView('home');}}><Home size={16}/> Início</button>
            <label>Turma <select value={classFilter} onChange={e=>{setClassFilter(e.target.value as ClassCode|'ALL');setReportStudentId(null);setSelectedStudentId(null);}}>
              <option value="ALL">Todas as turmas</option>
              {viewDataset.classes.map(c=><option key={c.code} value={c.code}>{c.code==='SEM_TURMA'?'Sem turma':c.code}</option>)}
            </select></label>
            {activeView==='dashboard'&&<div className="class-context-tabs"><button type="button" aria-pressed={directoryOpen} onClick={()=>setDirectoryOpen(true)}>Estudantes</button><button type="button" aria-pressed={!directoryOpen} onClick={()=>setDirectoryOpen(false)}>Caderno de orientação</button></div>}
          </div>}
          {activeView === 'dashboard' && authUser && activeRole==='apoio_eventos' && <InstitutionalExport role={activeRole} students={dataset.students} />}
          {activeView === 'dashboard' && activeRole !== 'apoio_eventos' && !directoryOpen && (
            <OrientationNotebook key={activeRole+'-'+classFilter+'-'+(authUser?.uid??(isPrivate?'local':'demo'))}
              dataset={scopedDataset} role={activeRole} mode={authUser?'institutional':isPrivate?'local':'demo'}
              onDirectory={()=>{setClassFilter('ALL');setDirectoryOpen(true);}}
              onOpenStudent={(student,newRecord)=>{setDrawerOpenNewRecord(Boolean(newRecord));setSelectedStudentId(student.id);}} />
          )}
          {activeView === 'dashboard' && !(authUser && activeRole==='apoio_eventos') && (activeRole==='apoio_eventos' || directoryOpen) && (
            <>
            {presentationMode&&activeRole!=='apoio_eventos' && <button type="button" className="notebook-secondary mb-5" onClick={()=>setDirectoryOpen(false)}>← Voltar ao caderno</button>}
            {authUser&&!authLoading&&<button type="button" className="no-print mb-3 text-sm text-blue-800 underline" onClick={async()=>{
              const updated=await refreshInstitutionalRoster(authUser.uid);
              showToast(updated?'Lista atualizada do servidor.':'Não foi possível atualizar a lista agora.');
            }}>Atualizar lista institucional</button>}
            {activeRole==='coordenacao'&&!authLoading&&<StudentRegistration key={authUser?.uid??(isPrivate?'local':'demo')} students={dataset.students} classFilter={classFilter} mode={authUser?'institutional':privateLinkMode?'invite':isPrivate?'vault':'demo'} onRegister={handleStudentRegistration}/>}
            <DashboardView
              compact={!presentationMode&&activeRole!=='apoio_eventos'}
              dataset={viewDataset}
              activeRole={activeRole}
              classFilter={classFilter}
              onClassFilterChange={setClassFilter}
              onSelectStudent={(student) => {
                setDrawerOpenNewRecord(false);
                setSelectedStudentId(student.id);
              }}
              onQuickLogStudent={(student) => {
                setDrawerOpenNewRecord(true);
                setSelectedStudentId(student.id);
              }}
              onJumpToKanban={() => setActiveView('kanban')}
              onJumpToRadar={() => setActiveView('radar')}
            />
            </>
          )}

          {activeView === 'kanban' && activeRole !== 'apoio_eventos' && (
            <KanbanView
              dataset={viewDataset}
              selectedClass={classFilter}
              onClassChange={setClassFilter}
              activeRole={activeRole}
              onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
              onSelectStudent={(student) => {
                setDrawerOpenNewRecord(false);
                setSelectedStudentId(student.id);
              }}
            />
          )}

          {(activeView === 'radar'||activeView==='reports') && activeRole !== 'apoio_eventos' && (
            <RadarReportsView
              key={activeRole+'-'+classFilter+'-'+activeView+'-'+(presentationStep??'')}
              dataset={viewDataset}
              scope={classFilter}
              section={presentationMode?'both':activeView==='reports'?'reports':'radar'}
              onOpenReports={()=>{setReportStudentId(null);setActiveView('reports');}}
              activeRole={activeRole}
              currentUserUid={currentUserUid}
              initialReportStudentId={reportStudentId}
              guideMode={presentationMode && presentationStep==='conselho' ? 'council' : undefined}
              institutionalMode={Boolean(authUser)}
              onSelectStudent={(student) => {
                setDrawerOpenNewRecord(false);
                setSelectedStudentId(student.id);
              }}
              onResolveFollowUp={handleResolveFollowUp}
              onConvokeSupport={handleConvokeSupport}
              onSaveCouncilDecision={handleSaveCouncilDecision}
              onLogReportExport={(label, targetId) =>
                appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)
              }
            />
          )}

          {activeView === 'workspace' && !authUser && activeRole !== 'apoio_eventos' && (
            <WorkspaceV2 key={classFilter+'-'+activeRole} privateMode={isPrivate} linkMode={privateLinkMode} students={scopedDataset.students} role={activeRole} entries={workspaceEntries} onChange={setWorkspaceEntries} />
          )}
          {activeView === 'governance' && activeRole === 'coordenacao' && (
            <GovernanceEtlView
              key={authUser?'institucional':'local'}
              institutionalMode={Boolean(authUser)}
              entries={workspaceEntries}
              onCheck={handleDocumentCheck}
              dataset={viewDataset}
              activeRole={activeRole}
              onChangeRole={handleChangeRole}
            />
          )}
        </main>
      </div>

      {/* 360° Student Side Drawer */}
      <StudentDrawer360
        key={selectedStudentId??'closed'}
        student={selectedStudent}
        openNewRecordInitially={drawerOpenNewRecord}
        dataset={viewDataset}
        activeRole={activeRole}
        currentUserName={currentUserName}
        currentUserUid={currentUserUid}
        onClose={() => {
          setSelectedStudentId(null);
          setDrawerOpenNewRecord(false);
        }}
        onCreateTimelineRecord={handleCreateTimelineRecord}
        onResolveFollowUp={handleResolveFollowUp}
        onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
        onUpdateSupportStatus={handleUpdateSupportStatus}
        onRequestPei={authUser ? fetchInstitutionalPei : undefined}
        onAuditSensitiveView={(stu, targetType, details) =>
          appendAudit('CONSULTA_DADO_SENSIVEL', targetType, stu.id, details)
        }
        onOpenFamilyReport={(studentId) => {
          if (presentationMode) setPresentationStep(null);
          setReportStudentId(studentId);
          setSelectedStudentId(null);
          setDrawerOpenNewRecord(false);
          setClassFilter(viewDataset.students.find(s=>s.id===studentId)?.classCode??'ALL');
          setActiveView('reports');
        }}
      />

      {/* Global Quick Timeline Entry Modal */}
      <QuickRecordModal
        open={quickModalOpen}
        students={scopedDataset.students}
        activeRole={activeRole}
        currentUserName={currentUserName}
        currentUserUid={currentUserUid}
        onClose={() => setQuickModalOpen(false)}
        onCreateTimelineRecord={handleCreateTimelineRecord}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      {privateLinkMode?<PrivateLinkGate>{(dataset,close)=><AppShell initialPrivateDataset={dataset} onCloseLink={close}/>}</PrivateLinkGate>:<AppShell />}
    </ErrorBoundary>
  );
}
