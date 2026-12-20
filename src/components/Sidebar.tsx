import React from 'react';
import { ClipboardCheck, FileText, HelpCircle, Home, LogIn, LogOut, Settings, UserRound, Users, UtensilsCrossed, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView, StaffRole } from '../types/pedagogical';
import { ROLE_LABELS } from '../lib/pedagogicalLogic';
import { useDialog } from '../lib/useDialog';

export type SidebarCounts = { overdue: number; students: number; council: number };

type Props = {
  activeView: ActiveView; onSelectView: (view: ActiveView) => void;
  activeRole: StaffRole; onChangeRole: (role: StaffRole) => void;
  counts: SidebarCounts; studentName?: string;
  privateMode?: boolean; presentationMode?: boolean;
  /** The real base opened from an encrypted invitation link: no login, nothing saved. */
  inviteMode?: boolean;
  authUser: User | null; authLoading: boolean; canSignIn?: boolean;
  onSignIn: () => void; onSignOut: () => void;
  mobileOpen: boolean; onCloseMobile: () => void; onOpenGuide?: () => void;
};

const ROLE_SUMMARIES: Record<StaffRole, string> = {
  coordenacao: 'Acesso completo, PEI e auditoria',
  mentor: 'Fichas, projetos, apoios e atendimentos',
  professor: 'Turmas, conselho, apoios e restrições alimentares',
  apoio_eventos: 'Somente restrições alimentares',
};

type Item = { id: ActiveView; label: string; hint: string; icon: React.FC<{ size?: number; 'aria-hidden'?: boolean }>; count?: number; tone?: 'danger' };

export function Sidebar({ activeView, onSelectView, activeRole, onChangeRole, counts, studentName, privateMode = false, presentationMode = false, inviteMode = false,
  authUser, authLoading, canSignIn = false, onSignIn, onSignOut, mobileOpen, onCloseMobile, onOpenGuide }: Props) {
  const mobileRef = useDialog<HTMLDivElement>(mobileOpen, onCloseMobile);
  const items: Item[] = activeRole === 'apoio_eventos'
    ? [{ id: 'dietary', label: 'Restrições alimentares', hint: 'Passeios e eventos', icon: UtensilsCrossed }]
    : [
      { id: 'home', label: 'Início', hint: 'O que precisa de atenção', icon: Home, count: counts.overdue || undefined, tone: 'danger' },
      { id: 'classes', label: 'Turmas', hint: 'Grade e último contato', icon: Users, count: counts.students },
      { id: 'student', label: 'Estudante', hint: studentName ?? 'Ficha completa', icon: UserRound },
      { id: 'council', label: 'Conselho', hint: 'Apoios e decisões', icon: ClipboardCheck, count: counts.council || undefined, tone: 'danger' },
      { id: 'reports', label: 'Relatórios', hint: 'Família, turma e eventos', icon: FileText },
      ...(activeRole === 'coordenacao' ? [{ id: 'admin' as const, label: 'Administração', hint: 'Cadastro, cofre e auditoria', icon: Settings }] : []),
    ];
  const roleLocked = privateMode || Boolean(authUser) || authLoading;

  const content = (roleControlId: string, mobile: boolean) => <div className="side">
    <div className="side-brand">
      <img src="/brand/positivo-internacional.jpg" alt="Colégio Positivo Internacional" />
      <span>Mentoria360</span>
      {mobile && <button type="button" className="icon-btn side-close" onClick={onCloseMobile} aria-label="Fechar menu lateral"><X size={20} aria-hidden="true" /></button>}
    </div>
    <nav aria-label="Navegação principal" className="side-nav">
      {items.map(item => {
        const Icon = item.icon;
        const active = activeView === item.id;
        return <button key={item.id} type="button" className="side-item" aria-current={active ? 'page' : undefined}
          onClick={() => { onSelectView(item.id); onCloseMobile(); }}>
          <Icon size={18} aria-hidden={true} />
          <span className="side-text"><span className="side-label">{item.label}</span><span className="side-hint">{item.hint}</span></span>
          {item.count !== undefined && <span className="side-count" data-tone={item.tone} aria-label={`${item.count} ${item.id === 'classes' ? 'estudantes' : 'pendentes'}`}>{item.count}</span>}
        </button>;
      })}
    </nav>
    {onOpenGuide && activeRole !== 'apoio_eventos' && <button type="button" className="side-item side-guide" onClick={() => { onCloseMobile(); onOpenGuide(); }}>
      <HelpCircle size={18} aria-hidden={true} />
      <span className="side-text"><span className="side-label">Guia rápido</span><span className="side-hint">Onde fica cada coisa</span></span>
    </button>}
    <div className="side-foot">
      <label htmlFor={roleControlId}>{authUser ? 'Perfil institucional' : inviteMode ? 'Sessão por convite (sem login)' : privateMode ? 'Sessão local (sem autenticação)' : 'Simular perfil (não é login)'}</label>
      <select id={roleControlId} disabled={roleLocked} value={activeRole} onChange={e => onChangeRole(e.target.value as StaffRole)}>
        {(Object.keys(ROLE_LABELS) as StaffRole[]).map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
      </select>
      <p>{inviteMode ? 'Base real aberta pelo link de convite, como coordenação. As mudanças valem só nesta sessão.'
        : privateMode ? 'Base real aberta como coordenação.' : ROLE_SUMMARIES[activeRole]}</p>
      {!presentationMode && !inviteMode && (authUser ? <div className="side-account">
        <p><strong>{authUser.displayName || 'Conta institucional'}</strong><span>{authUser.email}</span></p>
        <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={onSignOut}><LogOut size={14} aria-hidden="true" /> Sair da conta Google</button>
      </div> : <button type="button" className="btn btn-secondary btn-sm btn-block" disabled={!canSignIn || authLoading} onClick={onSignIn}>
        <LogIn size={14} aria-hidden="true" /> {authLoading ? 'Conectando…' : canSignIn ? 'Entrar com Google institucional' : 'Google indisponível neste modo'}
      </button>)}
    </div>
  </div>;

  return <>
    <aside className="side-desktop no-print">{content('role-switcher', false)}</aside>
    {mobileOpen && <div className="side-mobile no-print">
      <div className="dialog-backdrop" onClick={onCloseMobile} aria-hidden="true" />
      <div ref={mobileRef} role="dialog" aria-modal="true" aria-label="Menu de navegação" tabIndex={-1} className="side-mobile-panel">
        {content('role-switcher-mobile', true)}
      </div>
    </div>}
  </>;
}
