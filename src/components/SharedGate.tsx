import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CloudUpload, LockKeyhole, LogIn, LogOut } from 'lucide-react';
import { auth, db, readOwnAccess, signInWithGoogle, signOutGoogle, watchOwnAccess } from '../lib/firebase';
import { readPrivateBackup } from '../lib/privateImport';
import { describeFirestoreError, SharedSync, type SyncStatus } from '../lib/sharedSync';
import { importState, type SharedState } from '../lib/sharedStore';
import { nowFormatted } from '../lib/schoolDate';

export type SharedSession = { user: User; sync: SharedSync; initial: SharedState; status: SyncStatus; signOut: () => void };
type Phase = 'checking' | 'signedOut' | 'signingIn' | 'loading' | 'noAccess' | 'empty' | 'importing' | 'open' | 'error';

const ACCESS_TEXT: Record<string, string> = {
  none: 'Esta conta ainda não tem acesso à base da coordenação. Peça a alguém da coordenação para incluir o seu e-mail em Administração → Equipe.',
  inactive: 'O acesso desta conta foi desativado pela coordenação.',
  unverified: 'O Google não confirmou o e-mail desta conta.',
};

/** Entrada da base compartilhada: login com Google, conferência de acesso, primeira importação e abertura. */
export function SharedGate({ children }: { children: (session: SharedSession) => ReactNode }) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState('');
  const [initial, setInitial] = useState<SharedState | null>(null);
  const [status, setStatus] = useState<SyncStatus>({ pending: 0, error: '', savedAt: null });
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState('');
  const syncRef = useRef<SharedSync | null>(null);
  const accessRef = useRef<(() => void) | null>(null);

  const closeSync = () => { syncRef.current?.stop(); syncRef.current = null; accessRef.current?.(); accessRef.current = null; setInitial(null); };
  const open = useCallback(async (next: User) => {
    setPhase('loading'); setMessage('');
    try {
      const access = await readOwnAccess(next);
      if (access !== 'ok') { setMessage(ACCESS_TEXT[access]); setPhase('noAccess'); return; }
      closeSync();
      const sync = new SharedSync(db!, next.uid, {
        onStatus: setStatus,
        onFatal: text => { closeSync(); setMessage(text + ' Entre de novo para continuar.'); setPhase('error'); },
      });
      syncRef.current = sync;
      accessRef.current = watchOwnAccess(next, () => { closeSync(); setMessage(ACCESS_TEXT.inactive); setPhase('noAccess'); });
      const state = await sync.start();
      if (syncRef.current !== sync || auth?.currentUser?.uid !== next.uid) { sync.stop(); return; }
      if (!state) { setPhase('empty'); return; }
      setInitial(state); setPhase('open');
    } catch (error) { closeSync(); setMessage(describeFirestoreError(error)); setPhase('error'); }
  }, []);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, next => {
      setUser(next);
      if (!next) { closeSync(); setPhase('signedOut'); return; }
      void open(next);
    });
  }, [open]);

  useEffect(() => {
    if (!status.pending) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status.pending]);

  const signIn = async () => {
    setPhase('signingIn'); setMessage('');
    try { await signInWithGoogle(); }
    catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      setMessage(code.includes('popup-closed') || code.includes('cancelled-popup') ? '' : code.includes('popup-blocked')
        ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.' : 'Não foi possível entrar com o Google.');
      setPhase('signedOut');
    }
  };
  const signOut = useCallback(() => {
    if ((syncRef.current?.pending ?? 0) > 0 && !window.confirm('Ainda há alterações sendo salvas. Sair mesmo assim?')) return;
    closeSync(); setStatus({ pending: 0, error: '', savedAt: null });
    void signOutGoogle();
  }, []);
  const runImport = async () => {
    const sync = syncRef.current;
    if (!file || !sync) { setMessage('Escolha o arquivo da base (JSON do Mentoria360).'); return; }
    setMessage(''); setPhase('importing'); setProgress('Conferindo o arquivo…');
    try {
      const who = auth?.currentUser;
      if (!who) throw new Error('A sessão do Google expirou. Saia e entre de novo.');
      const state: SharedState = importState(await readPrivateBackup(file), { uid: who.uid, name: who.displayName || who.email || 'Coordenação' }, nowFormatted());
      await sync.importAll(state, (done, total) => setProgress(`Enviando para a base: ${done} de ${total} itens…`));
      setInitial(state); setPhase('open');
    } catch (error) {
      setMessage(error instanceof Error && !('code' in error) ? error.message : describeFirestoreError(error));
      setPhase('empty');
    }
  };

  if (phase === 'open' && initial && user && syncRef.current) return <>{children({ user, sync: syncRef.current, initial, status, signOut })}</>;

  return <main className="min-h-screen flex items-center justify-center bg-slate-50 p-5">
    <section className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4" aria-labelledby="gate-title">
      <img className="w-20 h-20 object-contain mx-auto" src="/brand/positivo-internacional.jpg" alt="Colégio Positivo Internacional" />
      <LockKeyhole className="mx-auto text-blue-800" size={28} aria-hidden="true" />
      <h1 id="gate-title" className="text-xl font-semibold text-slate-900">Mentoria360 • Coordenação</h1>

      {(phase === 'checking' || phase === 'loading') && <p role="status" className="text-sm text-slate-600">{phase === 'checking' ? 'Verificando a sessão…' : 'Abrindo a base compartilhada…'}</p>}

      {(phase === 'signedOut' || phase === 'signingIn') && <>
        <p className="text-sm text-slate-600">Entre com a sua conta Google da escola. O que a coordenação registra fica salvo na mesma base para toda a equipe.</p>
        <button type="button" className="btn btn-primary btn-block" disabled={phase === 'signingIn'} onClick={() => void signIn()}>
          <LogIn size={16} aria-hidden="true" /> {phase === 'signingIn' ? 'Abrindo o Google…' : 'Entrar com Google'}
        </button>
      </>}

      {phase === 'noAccess' && <>
        <p role="alert" className="text-sm text-slate-700">{message}</p>
        {user?.email && <p className="text-xs text-slate-500">Conta usada: {user.email}</p>}
      </>}

      {(phase === 'empty' || phase === 'importing') && <div className="space-y-3 text-left">
        <h2 className="text-base font-semibold text-slate-900">Base compartilhada vazia</h2>
        <p className="text-sm text-slate-600">Para começar, envie o arquivo da base do Mentoria360 (o mesmo JSON usado no cofre). Isso é feito uma única vez; depois, tudo o que a equipe alterar fica salvo aqui.</p>
        <label className="block text-sm font-medium text-slate-800" htmlFor="shared-import">Arquivo da base (JSON)</label>
        <input id="shared-import" type="file" accept=".json,application/json" disabled={phase === 'importing'} onChange={e => { setFile(e.target.files?.[0] ?? null); setMessage(''); }} />
        {phase === 'importing' && <p role="status" className="text-sm text-slate-600">{progress}</p>}
        <button type="button" className="btn btn-primary btn-block" disabled={phase === 'importing' || !file} onClick={() => void runImport()}>
          <CloudUpload size={16} aria-hidden="true" /> {phase === 'importing' ? 'Importando…' : 'Importar para a base compartilhada'}
        </button>
      </div>}

      {phase === 'error' && <>
        <p role="alert" className="text-sm text-slate-700">{message || 'Não foi possível abrir a base compartilhada.'}</p>
        {user && <button type="button" className="btn btn-primary btn-block" onClick={() => void open(user)}>Tentar de novo</button>}
      </>}
      {message && (phase === 'signedOut' || phase === 'empty') && <p role="alert" className="field-error">{message}</p>}

      {user && phase !== 'checking' && phase !== 'loading' && phase !== 'importing' && <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}>
        <LogOut size={14} aria-hidden="true" /> Sair desta conta</button>}
      <p className="text-xs text-slate-500">Acesso restrito às contas liberadas pela coordenação.</p>
    </section>
  </main>;
}
