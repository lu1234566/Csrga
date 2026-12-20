import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useDialog } from '../lib/useDialog';
import type { ContactInfo } from '../lib/coverage';
import { relativeDays, shortDate } from '../lib/coverage';
import { SCREEN_HELP, type HelpScreen } from '../lib/helpContent';

export function PageHeader({ title, kicker, description, actions, id }: {
  title: string; kicker?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; id?: string;
}) {
  return <header className="page-head">
    <div className="min-w-0">
      {kicker && <p className="page-kicker">{kicker}</p>}
      <h1 id={id}>{title}</h1>
      {description && <p className="page-description">{description}</p>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}

export function Dialog({ open, title, description, onClose, children, size = 'md' }: {
  open: boolean; title: string; description?: string; onClose: () => void; children: React.ReactNode; size?: 'md' | 'lg';
}) {
  const ref = useDialog<HTMLDivElement>(open, onClose);
  if (!open) return null;
  return <div className="dialog-layer no-print">
    <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
    <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={'dialog dialog-' + size}>
      <header className="dialog-head">
        <div className="min-w-0"><h2>{title}</h2>{description && <p>{description}</p>}</div>
        <button type="button" className="icon-btn" aria-label={'Fechar ' + title.toLowerCase()} onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="dialog-body">{children}</div>
    </div>
  </div>;
}

export function Field({ id, label, required, hint, error, children, className = '' }: {
  id: string; label: React.ReactNode; required?: boolean; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string;
}) {
  return <div className={'field ' + className}>
    <label htmlFor={id}>{label}{required && <span className="field-required" aria-hidden="true"> *</span>}</label>
    {children}
    {hint && !error && <p className="field-hint" id={id + '-hint'}>{hint}</p>}
    {error && <p className="field-error" id={id + '-error'} role="alert">{error}</p>}
  </div>;
}
export const describedBy = (id: string, error?: string, hint?: boolean) =>
  error ? id + '-error' : hint ? id + '-hint' : undefined;

export function Tabs<T extends string>({ label, items, value, onChange, idPrefix }: {
  label: string; items: { id: T; label: React.ReactNode; hidden?: boolean }[]; value: T; onChange: (id: T) => void; idPrefix: string;
}) {
  const visible = items.filter(item => !item.hidden);
  const move = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = visible[(index + (event.key === 'ArrowRight' ? 1 : -1) + visible.length) % visible.length];
    onChange(next.id);
    requestAnimationFrame(() => document.getElementById(idPrefix + '-tab-' + next.id)?.focus());
  };
  return <div role="tablist" aria-label={label} className="tabs">
    {visible.map((item, index) => <button key={item.id} type="button" role="tab" id={idPrefix + '-tab-' + item.id}
      aria-selected={value === item.id} aria-controls={idPrefix + '-panel'} tabIndex={value === item.id ? 0 : -1}
      onKeyDown={event => move(event, index)} onClick={() => onChange(item.id)}>{item.label}</button>)}
  </div>;
}

export function ContactCell({ info, today, label }: { info: ContactInfo; today: string; label: string }) {
  if (info.status === 'na') return <span className="contact contact-na" aria-label={label + ': não se aplica'}>—</span>;
  return <span className={'contact contact-' + info.status} title={label}>
    <span className="contact-dot" aria-hidden="true" />
    {info.last ? <span><strong>{shortDate(info.last, today)}</strong><small>{relativeDays(info.days)}</small></span>
      : <span><strong>Sem registro</strong></span>}
  </span>;
}

/** Ajuda curta e recolhida no cabeçalho de cada tela. */
export function PageHelp({ screen }: { screen: HelpScreen }) {
  return <details className="page-help no-print">
    <summary><HelpCircle size={15} aria-hidden="true" /> Como usar esta tela</summary>
    <ol>{SCREEN_HELP[screen].steps.map(step => <li key={step}>{step}</li>)}</ol>
  </details>;
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty-state"><p className="empty-title">{title}</p>{children && <div className="empty-body">{children}</div>}</div>;
}
