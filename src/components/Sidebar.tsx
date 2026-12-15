import React from 'react';
import {
  Kanban,
  Home,
  FileText,
  LayoutGrid,
  LogIn,
  LogOut,
  Radar,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView, StaffRole } from '../types/pedagogical';
import { ROLE_LABELS } from '../lib/pedagogicalLogic';

interface SidebarCounts {
  totalStudents: number;
  projectsAttention: number;
  radarPending: number;
}

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  activeRole: StaffRole;
  onChangeRole: (role: StaffRole) => void;
  counts: SidebarCounts;
  privateMode?: boolean;
  presentationMode?: boolean;
  authUser: User | null;
  authLoading: boolean;
  canSignIn?:boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ROLE_SUMMARIES: Record<StaffRole, string> = {
  coordenacao: 'Acesso completo, PEI clínico e auditoria LGPD',
  mentor: 'Ficha 360°, projetos, apoios e atendimentos',
  professor: 'Turmas, conselho, apoios e restrições alimentares',
  apoio_eventos: 'Somente leitura de restrições alimentares',
};

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  hint: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Início', hint: 'Escolher turma', icon: Home },
  { id: 'dashboard', label: 'Estudantes', hint: 'Lista e caderno', icon: LayoutGrid },
  { id: 'kanban', label: 'Central de Projetos', hint: 'PP, CAS e Extended Essay', icon: Kanban },
  { id: 'radar', label: 'Radar pedagógico', hint: 'Pendências e alertas', icon: Radar },
  { id: 'reports', label: 'Relatórios', hint: 'Individual, turma e conselho', icon: FileText },
  { id: 'workspace', label: 'Gestão V2', hint: 'Matrículas, tarefas e módulos', icon: LayoutGrid },
  { id: 'governance', label: 'Governança & ETL', hint: 'LGPD, auditoria e scripts', icon: ShieldCheck },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  activeRole,
  onChangeRole,
  counts,
  privateMode = false,
  presentationMode = false,
  authUser,
  authLoading,
  canSignIn=false,
  onSignIn,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) => {
  const isEventsOnly = activeRole === 'apoio_eventos';

  const getCountForItem = (id: ActiveView): number | null => {
    if (isEventsOnly || activeView==='home') return null;
    if (id === 'dashboard') return counts.totalStudents;
    if (id === 'kanban') return counts.projectsAttention;
    if (id === 'radar') return counts.radarPending;
    return null;
  };

  const content = (roleControlId:string) => (
    <div className="flex flex-col h-full bg-[#122c47] border-r border-[#29465f] w-64 shrink-0">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#a1aca0]/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/brand/positivo-internacional.jpg" alt="Colégio Positivo Internacional" className="w-10 h-10 rounded-lg object-contain bg-white shrink-0" />
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Mentoria360
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu lateral"
          className="lg:hidden p-2 -mr-2 text-slate-300 hover:text-white rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const disabledForEvents = (isEventsOnly && item.id !== 'dashboard') || (item.id === 'governance' && activeRole !== 'coordenacao');
          const count = getCountForItem(item.id);
          if (disabledForEvents || (authUser && item.id === 'workspace')) return null;

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabledForEvents}
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left rounded-lg transition-colors duration-75 ${
                isActive
                  ? 'bg-white text-[#123452]'
                  : disabledForEvents
                    ? 'text-slate-300 cursor-not-allowed'
                    : 'text-slate-100 hover:bg-[#244765] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#235347]'
                      : disabledForEvents
                        ? 'text-slate-300'
                        : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[11px] leading-tight mt-0.5 truncate ${
                      isActive ? 'text-[#315a4d]' : 'text-slate-400'
                    }`}
                  >
                    {item.hint}
                  </div>
                </div>
              </div>
              {count !== null && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    isActive
                      ? 'text-[#173c32] font-semibold'
                      : item.id === 'radar' && count > 0
                        ? 'text-rose-300 font-medium'
                        : item.id === 'kanban' && count > 0
                          ? 'text-amber-300 font-medium'
                          : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {isEventsOnly && (
          <p className="px-3 pt-3 text-xs text-slate-500 leading-relaxed">
            Perfil Apoio / Eventos tem acesso restrito à lista de restrições alimentares e alergias.
          </p>
        )}
      </nav>

      <div className="p-4 border-t border-[#a1aca0]/40 space-y-3 bg-[#edf2f6]">
        <div>
          <label
            htmlFor={roleControlId}
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            {authUser ? 'Perfil institucional' : privateMode ? 'Sessão local privada (sem autenticação)' : 'Simulação de perfil (não é autenticação)'}
          </label>
          <select
            id={roleControlId}
            disabled={privateMode||Boolean(authUser)||authLoading}
            value={activeRole}
            onChange={(e) => onChangeRole(e.target.value as StaffRole)}
            className="w-full px-2.5 py-2 text-xs font-medium text-slate-900 bg-white border border-[#a1aca0]/40 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
          >
            {(Object.keys(ROLE_LABELS) as StaffRole[]).map((roleKey) => (
              <option key={roleKey} value={roleKey}>
                {ROLE_LABELS[roleKey]}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
            {privateMode ? 'Visão de conferência; não representa permissões institucionais.' : ROLE_SUMMARIES[activeRole]}
          </p>
        </div>

        {!presentationMode && <div className="pt-3 border-t border-[#a1aca0]/40/80">
          {authUser ? (
            <div className="space-y-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {authUser.displayName || 'Conta Institucional'}
                </p>
                <p className="text-xs text-slate-500 truncate">{authUser.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#a1aca0]/40 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair da conta Google
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!canSignIn||authLoading}
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authLoading ? 'Conectando...' : canSignIn ? 'Entrar com Google institucional' : 'Google indisponível neste modo'}
            </button>
          )}
        </div>}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen shrink-0 no-print">
        {content('role-switcher')}
      </aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{content('role-switcher-mobile')}</div>
        </div>
      )}
    </>
  );
};
