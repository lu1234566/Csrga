import { initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver, browserSessionPersistence, connectAuthEmulator, GoogleAuthProvider, initializeAuth, signInWithCredential, signInWithPopup, signOut, type User,
} from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, onSnapshot, writeBatch } from 'firebase/firestore';
import { firebaseConfig, sharedConfigured, useEmulators } from './sharedConfig';

export { sharedConfigured };
const app = sharedConfigured ? initializeApp(firebaseConfig) : null;
// A sessão do Google vale só para esta aba: fechar a aba encerra o acesso. Os dados ficam só na memória.
export const auth = app ? initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver }) : null;
export const db = app ? getFirestore(app, import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)') : null;
if (useEmulators && auth && db) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const emailDomain = (email: string) => normalizeEmail(email).split('@')[1] ?? '';

export async function signInWithGoogle(): Promise<User> {
  if (!auth) throw new Error('Base compartilhada não configurada.');
  if (useEmulators) {
    // Só nos testes com o emulador (projeto demo-*): conta Google fictícia, sem janela do Google.
    const email = window.prompt('Conta Google de teste (emulador)')?.trim().toLowerCase();
    if (!email) throw Object.assign(new Error('cancelado'), { code: 'auth/popup-closed-by-user' });
    const claims = { sub: 'test-' + email.replace(/[^a-z0-9]/g, '-'), email, email_verified: true, name: email.split('@')[0] };
    return (await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(claims)))).user;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, provider)).user;
}
export async function signOutGoogle(): Promise<void> { if (auth) await signOut(auth); }

/** Lista de acesso: staff/{e-mail} com active=true. Cada pessoa pode ler a própria entrada. */
export async function readOwnAccess(user: User): Promise<'ok' | 'none' | 'inactive' | 'unverified'> {
  if (!db || !user.email) return 'none';
  if (!user.emailVerified) return 'unverified';
  const snapshot = await getDoc(doc(db, 'staff', normalizeEmail(user.email)));
  if (!snapshot.exists()) return 'none';
  return snapshot.data().active === true ? 'ok' : 'inactive';
}

/** Avisa quando o acesso da própria conta é retirado com o app aberto, para fechar a sessão na hora. */
export function watchOwnAccess(user: User, onLost: () => void): () => void {
  if (!db || !user.email) return () => undefined;
  return onSnapshot(doc(db, 'staff', normalizeEmail(user.email)), snapshot => {
    if (!snapshot.exists() || snapshot.data().active !== true) onLost();
  }, () => onLost());
}

export type StaffAccess = { email: string; name: string; active: boolean };
/** Libera ou retira o acesso de colegas. Nunca retira o acesso de quem está gravando. */
export async function saveStaffAccess(user: User, rows: StaffAccess[]): Promise<void> {
  if (!db || !user.email || !rows.length) return;
  const own = normalizeEmail(user.email);
  const batch = writeBatch(db);
  for (const row of rows) {
    const email = normalizeEmail(row.email);
    if (email === own && !row.active) continue;
    batch.set(doc(db, 'staff', email), { email, name: row.name.slice(0, 100), active: row.active, _by: user.uid });
  }
  await batch.commit();
}
