import React, { useCallback, useState } from 'react';
import type { User } from 'firebase/auth';
import { WorkspaceV2, type WorkspaceEntry } from './components/WorkspaceV2';
import { readPrivateBase } from './lib/privateImport';
import { hasPrivateVault, writePrivateVault, openPrivateVault, removePrivateVault } from './lib/privateVault';
import { Menu, Plus } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { StudentDrawer360 } from './components/StudentDrawer360';
import { KanbanView } from './components/KanbanView';
import { RadarReportsView } from './components/RadarReportsView';
import { GovernanceEtlView } from './components/GovernanceEtlView';
import { QuickRecordModal } from './components/QuickRecordModal';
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

const TODAY = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

const VIEW_BREADCRUMBS: Record<ActiveView, string> = {
  dashboard: 'Ano Letivo 2026 / Painel Geral & Turmas',
  kanban: 'Ano Letivo 2026 / Central de Projetos (Kanban)',
  radar: 'Ano Letivo 2026 / Radar Pedagógico & Relatórios',
  governance: 'Ano Letivo 2026 / Governança LGPD & Saneamento ETL',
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

function loadInitialDataset(): HubDataset { return generateSeedDataset2026(); }

function AppShell() {
  const [dataset, setDataset] = useState<HubDataset>(() => loadInitialDataset());
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [activeRole, setActiveRole] = useState<StaffRole>('coordenacao');
  const [classFilter, setClassFilter] = useState<ClassCode | 'ALL'>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [drawerOpenNewRecord, setDrawerOpenNewRecord] = useState(false);
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const authUser: User | null = null;
  const authLoading = false;
  const isPrivate = dataset.sourceMode === 'local';
  const [workspaceEntries, setWorkspaceEntries] = useState<WorkspaceEntry[]>([]);
  const [vaultExists,setVaultExists] = useState(hasPrivateVault);
  const [vaultPassword,setVaultPassword] = useState('');
  const [vaultConfirmation,setVaultConfirmation] = useState('');
  const [pendingFile,setPendingFile] = useState<File|null>(null);
  const [vaultBusy,setVaultBusy] = useState(false);
  const [vaultError,setVaultError] = useState('');
  const [sessionPassword,setSessionPassword] = useState('');

  const sidebarCounts = React.useMemo(() => {
    const kpis = computeKpis(dataset, 'ALL', activeRole, TODAY);
    const studentsWithSupport = new Set(dataset.supportPlans.map((p) => p.studentId));
    const councilNoSupport = dataset.students.filter(
      (s) => s.councilAlert && !studentsWithSupport.has(s.id)
    ).length;
    return {
      totalStudents: kpis.totalStudents,
      projectsAttention: kpis.projectsAtRiskOrUnthemed,
      radarPending: kpis.overdueFollowUps + councilNoSupport,
    };
  }, [dataset, activeRole]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Private base is encrypted at rest locally and decrypted only for the active session. Never send student data to the cloud or a role simulator.
  const currentUserName = isPrivate ? 'Sessão local (sem autenticação)' :
    (activeRole === 'coordenacao'
      ? 'Coord. Patrícia Duarte'
      : activeRole === 'mentor'
        ? 'Prof. Henrique Bastos'
        : activeRole === 'professor'
          ? 'Profa. Carla Rezende'
          : 'Equipe de Eventos');

  const currentUserUid = `local_${activeRole}`;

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
    [activeRole, authUser, currentUserName, currentUserUid]
  );

  const handleChangeRole = (role: StaffRole) => {
    if (isPrivate) return;
    setActiveRole(role);
    if (role !== 'coordenacao' && activeView === 'governance') setActiveView('dashboard');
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

  const handleSignIn = () => showToast('Sessão local: login e sincronização indisponíveis.');
  const activatePrivate = (imported:HubDataset, entries:WorkspaceEntry[], password:string) => {
    setDataset(imported); setActiveRole('coordenacao'); setActiveView('dashboard'); setClassFilter('ALL'); setSelectedStudentId(null); setQuickModalOpen(false); setReportStudentId(null); setWorkspaceEntries(entries);
    setSessionPassword(password); setVaultPassword(''); setVaultConfirmation(''); setPendingFile(null); setVaultError('');
  };
  const handlePrivateImport = async () => {
    if(!pendingFile||vaultBusy)return;
    if(vaultPassword.length<12||vaultPassword!==vaultConfirmation){setVaultError('Use uma senha de pelo menos 12 caracteres e confirme-a.');return;}
    setVaultBusy(true);setVaultError('');
    try {
      if(hasPrivateVault())throw new Error('Já existe uma base salva. Desbloqueie-a ou remova-a antes de importar outra.');
      const imported=await readPrivateBase(pendingFile);
      await writePrivateVault({dataset:imported,entries:[]},vaultPassword);
      setVaultExists(true);activatePrivate(imported,[],vaultPassword);
      showToast(`${imported.students.length} cadastros reais carregados e base cifrada salva neste navegador.`);
    } catch(e){setVaultError(e instanceof Error?e.message:'Falha ao salvar a base.');}finally{setVaultBusy(false);}
  };
  const unlockPrivate = async () => {
    if(vaultBusy)return;
    setVaultBusy(true);setVaultError('');
    try { const snapshot=await openPrivateVault(vaultPassword);activatePrivate(snapshot.dataset,snapshot.entries,vaultPassword);showToast('Base real desbloqueada.');}
    catch(e){setVaultError(e instanceof Error?e.message:'Falha ao abrir o cofre.');}finally{setVaultBusy(false);}
  };
  const savePrivate = async () => {
    if(!isPrivate||vaultBusy||!sessionPassword)return;
    setVaultBusy(true);setVaultError('');
    try { await writePrivateVault({dataset,entries:workspaceEntries},sessionPassword);showToast('Base e registros salvos no cofre local.');}
    catch(e){setVaultError(e instanceof Error?e.message:'Falha ao salvar.');}finally{setVaultBusy(false);}
  };
  const clearPrivateBase = () => {
    if (!window.confirm('Bloquear a base local? Alterações desde o último salvamento serão perdidas.')) return;
    setDataset(generateSeedDataset2026()); setWorkspaceEntries([]); setSelectedStudentId(null); setQuickModalOpen(false); setReportStudentId(null); setActiveView('dashboard'); setClassFilter('ALL');setSessionPassword('');setVaultPassword('');setVaultConfirmation('');setVaultError('');
  };
  const deletePrivate = () => {
    if(!window.confirm('Remover a cópia local cifrada e todos os registros nela salvos? Mantenha seu arquivo original.'))return;
    try{removePrivateVault();setVaultExists(false);setVaultPassword('');setVaultConfirmation('');setVaultError('');setPendingFile(null);}
    catch(e){setVaultError('Não foi possível remover o cofre local.');}
  };
  const handleSignOut = () => {};

  const handleCreateTimelineRecord = (input: Omit<TimelineRecord, 'id'>) => {
    const newId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: TimelineRecord = { id: newId, ...input };
    const student = dataset.students.find((s) => s.id === input.studentId);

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

  const handleResolveFollowUp = (recordId: string) => {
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
    let targetStudent: Student | undefined;
    let updatedMilestone: HubDataset['milestones'][number] | undefined;

    setDataset((prev) => {
      const nextMilestones = prev.milestones.map((m) => {
        if (m.id === milestoneId) {
          updatedMilestone = { ...m, stageStatus };
          targetStudent = prev.students.find((s) => s.id === m.studentId);
          return updatedMilestone;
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
    let targetStudent: Student | undefined;
    let updatedPlan: HubDataset['supportPlans'][number] | undefined;

    setDataset((prev) => {
      const nextPlans = prev.supportPlans.map((p) => {
        if (p.id === planId) {
          updatedPlan = {
            ...p,
            status,
            attendanceRate: p.attendanceRate,
          };
          targetStudent = prev.students.find((s) => s.id === p.studentId);
          return updatedPlan;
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
    const newId = `sp_${student.id}_${Date.now()}`;
    const newPlan = {
      id: newId,
      studentId: student.id,
      classCode: student.classCode,
      subject,
      status: 'convocado' as SupportStatus,
      attendanceRate: 0,
      hasPei: student.hasPei,
    };

    setDataset((prev) => ({
      ...prev,
      supportPlans: [newPlan, ...prev.supportPlans],
    }));



    appendAudit(
      'CONVOCACAO_APOIO',
      'support_plan',
      newId,
      `${student.fullName} convocado(a) para apoio de ${subject} via Radar Pedagógico.`
    );
    showToast(`${student.fullName} convocado(a) para apoio em ${subject}.`);
  };

  const selectedStudent = selectedStudentId
    ? dataset.students.find((s) => s.id === selectedStudentId) || null
    : null;

  const canCreateRecords = getAllowedTimelineCategoriesForRole(activeRole).length > 0;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        activeRole={activeRole}
        onChangeRole={handleChangeRole}
        counts={sidebarCounts}
        privateMode={isPrivate}
        authUser={authUser}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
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
                {VIEW_BREADCRUMBS[activeView]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              {ROLE_LABELS[activeRole]}
            </span>

            {canCreateRecords && (
              <button
                type="button"
                onClick={() => setQuickModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo Registro
              </button>
            )}
          </div>
        </header>

        <section className="bg-amber-50 text-amber-900 px-6 py-3 text-xs border-b border-amber-200 space-y-3">
          <div className="flex flex-wrap items-center gap-3"><span className="flex-1">{isPrivate?'Base real desbloqueada • Cofre local neste navegador. Salve as alterações antes de fechar. Sem sincronização ou autenticação institucional.':vaultExists?'Base real salva neste navegador. Digite a senha para abrir os dados.':'Demonstração • Importe a base real uma única vez em navegador autorizado.'}</span>
          {isPrivate&&<><button type="button" disabled={vaultBusy} className="rounded bg-blue-700 text-white px-3 py-2" onClick={()=>void savePrivate()}>Salvar alterações</button><button type="button" disabled={vaultBusy} className="rounded border border-amber-500 px-3 py-2" onClick={clearPrivateBase}>Bloquear base</button></>}
          </div>
          {!isPrivate&&<form onSubmit={e=>{e.preventDefault();void(vaultExists?unlockPrivate():handlePrivateImport());}} className="flex flex-wrap items-end gap-2">
            {!vaultExists&&<label className="flex flex-col gap-1">Base real (JSON)<input type="file" accept=".json,application/json" required onChange={e=>setPendingFile(e.target.files?.[0]??null)} className="max-w-xs"/></label>}
            <label className="flex flex-col gap-1">Senha do cofre<input type="password" required minLength={vaultExists?1:12} autoComplete={vaultExists?'current-password':'new-password'} value={vaultPassword} onChange={e=>setVaultPassword(e.target.value)} className="rounded border px-2 py-2 bg-white"/></label>
            {!vaultExists&&<label className="flex flex-col gap-1">Confirmar senha<input type="password" required minLength={12} autoComplete="new-password" value={vaultConfirmation} onChange={e=>setVaultConfirmation(e.target.value)} className="rounded border px-2 py-2 bg-white"/></label>}
            <button type="submit" disabled={vaultBusy} className="rounded bg-blue-700 text-white px-3 py-2 font-medium disabled:opacity-50">{vaultBusy?'Processando...':vaultExists?'Desbloquear base real':'Importar e salvar base real'}</button>
            {vaultExists&&<button type="button" disabled={vaultBusy} className="underline px-2 py-2" onClick={deletePrivate}>Remover cópia local</button>}
          </form>}
          {vaultError&&<p role="alert" className="text-red-800">{vaultError}</p>}
          {!isPrivate&&<p>Use senha forte e guarde-a em local seguro. O cofre não é sincronizado; limpar os dados do site pode apagá-lo. Não envie o JSON ao chat do AI Studio.</p>}
        </section>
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
          {activeView === 'dashboard' && (
            <DashboardView
              dataset={dataset}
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
          )}

          {activeView === 'kanban' && activeRole !== 'apoio_eventos' && (
            <KanbanView
              dataset={dataset}
              activeRole={activeRole}
              onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
              onSelectStudent={(student) => {
                setDrawerOpenNewRecord(false);
                setSelectedStudentId(student.id);
              }}
            />
          )}

          {activeView === 'radar' && activeRole !== 'apoio_eventos' && (
            <RadarReportsView
              dataset={dataset}
              activeRole={activeRole}
              currentUserUid={currentUserUid}
              initialReportStudentId={reportStudentId}
              onSelectStudent={(student) => {
                setDrawerOpenNewRecord(false);
                setSelectedStudentId(student.id);
              }}
              onResolveFollowUp={handleResolveFollowUp}
              onConvokeSupport={handleConvokeSupport}
              onLogReportExport={(label, targetId) =>
                appendAudit('EXPORTACAO_RELATORIO', 'report', targetId, label)
              }
            />
          )}

          {activeView === 'workspace' && activeRole !== 'apoio_eventos' && (
            <WorkspaceV2 privateMode={isPrivate} students={dataset.students} role={activeRole} entries={workspaceEntries} onChange={setWorkspaceEntries} />
          )}
          {activeView === 'governance' && activeRole === 'coordenacao' && (
            <GovernanceEtlView
              dataset={dataset}
              activeRole={activeRole}
              onChangeRole={handleChangeRole}
            />
          )}
        </main>
      </div>

      {/* 360° Student Side Drawer */}
      <StudentDrawer360
        student={selectedStudent}
        openNewRecordInitially={drawerOpenNewRecord}
        dataset={dataset}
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
        onAuditSensitiveView={(stu, targetType, details) =>
          appendAudit('CONSULTA_DADO_SENSIVEL', targetType, stu.id, details)
        }
        onOpenFamilyReport={(studentId) => {
          setReportStudentId(studentId);
          setSelectedStudentId(null);
          setDrawerOpenNewRecord(false);
          setActiveView('radar');
        }}
      />

      {/* Global Quick Timeline Entry Modal */}
      <QuickRecordModal
        open={quickModalOpen}
        students={dataset.students}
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
      <AppShell />
    </ErrorBoundary>
  );
}
