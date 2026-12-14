import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Menu, Plus } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { StudentDrawer360 } from './components/StudentDrawer360';
import { KanbanView } from './components/KanbanView';
import { RadarReportsView } from './components/RadarReportsView';
import { GovernanceEtlView } from './components/GovernanceEtlView';
import { QuickRecordModal } from './components/QuickRecordModal';
import { generateSeedDataset2026, REFERENCE_TODAY } from './data/seed2026';
import {
  auth,
  fetchCloudOverlay,
  persistAuditLog,
  persistMilestoneUpdate,
  persistSupportUpdate,
  persistTimelineRecord,
  signInWithGoogleStaff,
  signOutStaff,
} from './lib/firebase';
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

const LOCAL_STORAGE_KEY = 'mentoria360_state_v1';

const VIEW_BREADCRUMBS: Record<ActiveView, string> = {
  dashboard: 'Ano Letivo 2026 / Painel Geral & Turmas',
  kanban: 'Ano Letivo 2026 / Central de Projetos (Kanban)',
  radar: 'Ano Letivo 2026 / Radar Pedagógico & Relatórios',
  governance: 'Ano Letivo 2026 / Governança LGPD & Saneamento ETL',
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

function loadInitialDataset(): HubDataset {
  const base = generateSeedDataset2026();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<HubDataset>;
    if (
      Array.isArray(saved.students) &&
      saved.students.length === 93 &&
      Array.isArray(saved.timelineRecords) &&
      Array.isArray(saved.milestones) &&
      Array.isArray(saved.supportPlans) &&
      Array.isArray(saved.auditLogs)
    ) {
      return {
        ...base,
        timelineRecords: saved.timelineRecords,
        milestones: saved.milestones,
        supportPlans: saved.supportPlans,
        auditLogs: saved.auditLogs,
      };
    }
  } catch {
    // Ignore malformed local storage
  }
  return base;
}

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

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const sidebarCounts = React.useMemo(() => {
    const kpis = computeKpis(dataset, 'ALL', activeRole, REFERENCE_TODAY);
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

  // Persist dataset deltas to localStorage for seamless reload continuity
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({
          students: dataset.students,
          timelineRecords: dataset.timelineRecords,
          milestones: dataset.milestones,
          supportPlans: dataset.supportPlans,
          auditLogs: dataset.auditLogs,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [dataset]);

  // Listen to Firebase Auth state & pull Firestore overlay once authenticated
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const overlay = await fetchCloudOverlay(activeRole);
          setDataset((prev) => {
            const existingTlIds = new Set(prev.timelineRecords.map((t) => t.id));
            const mergedTl = [
              ...overlay.timelineRecords.filter((t) => !existingTlIds.has(t.id)),
              ...prev.timelineRecords,
            ];

            const msMap = new Map(overlay.milestones.map((m) => [m.id, m]));
            const mergedMs = prev.milestones.map((m) => {
              const cloudM = msMap.get(m.id);
              return cloudM?.stageStatus ? { ...m, stageStatus: cloudM.stageStatus } : m;
            });

            const spMap = new Map(overlay.supportPlans.map((p) => [p.id, p]));
            const mergedSp = prev.supportPlans.map((p) => {
              const cloudP = spMap.get(p.id);
              return cloudP?.status ? { ...p, status: cloudP.status } : p;
            });

            const existingAudIds = new Set(prev.auditLogs.map((a) => a.id));
            const mergedAud = [
              ...overlay.auditLogs.filter((a) => !existingAudIds.has(a.id)),
              ...prev.auditLogs,
            ];

            return {
              ...prev,
              timelineRecords: mergedTl,
              milestones: mergedMs,
              supportPlans: mergedSp,
              auditLogs: mergedAud,
            };
          });
        } catch {
          // Graceful fallback if cloud rules restrict current role or offline
        }
      }
    });
    return unsubscribe;
  }, [activeRole]);

  const currentUserName =
    authUser?.displayName ||
    (activeRole === 'coordenacao'
      ? 'Coord. Patrícia Duarte'
      : activeRole === 'mentor'
        ? 'Prof. Henrique Bastos'
        : activeRole === 'professor'
          ? 'Profa. Carla Rezende'
          : 'Equipe de Eventos');

  const currentUserUid = authUser?.uid || `local_${activeRole}`;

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
      if (authUser) {
        void persistAuditLog(entry).catch(() => {});
      }
    },
    [activeRole, authUser, currentUserName, currentUserUid]
  );

  const handleChangeRole = (role: StaffRole) => {
    setActiveRole(role);
    if (role === 'apoio_eventos') {
      setSelectedStudentId(null);
      setDrawerOpenNewRecord(false);
      setQuickModalOpen(false);
      if (activeView === 'kanban' || activeView === 'radar') {
        setActiveView('dashboard');
      }
    }
    showToast(`Visão alterada para: ${ROLE_LABELS[role]}`);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogleStaff();
      showToast('Sessão Google conectada com sincronização Firestore ativa.');
    } catch {
      showToast('Não foi possível concluir o login Google neste navegador.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutStaff();
    showToast('Sessão Google encerrada.');
  };

  const handleCreateTimelineRecord = (input: Omit<TimelineRecord, 'id'>) => {
    const newId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: TimelineRecord = { id: newId, ...input };
    const student = dataset.students.find((s) => s.id === input.studentId);

    setDataset((prev) => ({
      ...prev,
      timelineRecords: [created, ...prev.timelineRecords],
    }));

    if (student && authUser) {
      void persistTimelineRecord(student, created).catch(() => {});
    }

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

    if (targetStudent && updatedMilestone && authUser) {
      void persistMilestoneUpdate(targetStudent, updatedMilestone).catch(() => {});
    }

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
            attendanceRate:
              status === 'nao_frequenta' ? 20 : status === 'concluido' ? 100 : 88,
          };
          targetStudent = prev.students.find((s) => s.id === p.studentId);
          return updatedPlan;
        }
        return p;
      });
      return { ...prev, supportPlans: nextPlans };
    });

    if (targetStudent && updatedPlan && authUser) {
      void persistSupportUpdate(targetStudent, updatedPlan).catch(() => {});
    }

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
      attendanceRate: 85,
      hasPei: student.hasPei,
    };

    setDataset((prev) => ({
      ...prev,
      supportPlans: [newPlan, ...prev.supportPlans],
    }));

    if (authUser) {
      void persistSupportUpdate(student, newPlan).catch(() => {});
    }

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

          {activeView === 'governance' && (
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
