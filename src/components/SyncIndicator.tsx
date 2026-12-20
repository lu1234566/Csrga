import { AlertTriangle, CheckCircle2, LoaderCircle } from 'lucide-react';
import type { SyncStatus } from '../lib/sharedSync';

/** Estado da gravação na base compartilhada, sempre visível no topo. */
export function SyncIndicator({ status }: { status: SyncStatus }) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (status.error) return <span role="alert" className="sync-pill" data-state="error" title={status.error}><AlertTriangle size={14} aria-hidden="true" /> Não salvo</span>;
  if (status.pending) return <span role="status" className="sync-pill" data-state="saving"><LoaderCircle size={14} aria-hidden="true" /> {offline ? 'Sem conexão: aguardando' : 'Salvando…'}</span>;
  return <span role="status" className="sync-pill" data-state="saved"><CheckCircle2 size={14} aria-hidden="true" /> Salvo</span>;
}
