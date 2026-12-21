import type { HubDataset } from '../types/pedagogical';
import type { WorkspaceEntry } from '../components/WorkspaceV2';
import { validatePrivateDataset } from './privateImport';

const LEGACY_KEY = 'mentoria360_private_vault_v1';
const DB_NAME = 'mentoria360_private_vault_v2';
const STORE = 'encrypted';
const KEY = 'snapshot';
const ITERATIONS = 600_000;
type Snapshot = { dataset: HubDataset; entries: WorkspaceEntry[] };
type Envelope = { version: 1; salt: number[]; iv: number[]; ciphertext: string };

function webCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error('O cofre requer HTTPS ou localhost.');
  return globalThis.crypto;
}

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('Armazenamento cifrado indisponível neste navegador.'));
    const request = globalThis.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o cofre.'));
    request.onblocked = () => reject(new Error('Feche as outras abas do Mentoria360 e tente de novo.'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openStore();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(request.error ?? tx.error ?? new Error('Não foi possível concluir a operação no cofre.'));
    });
  } finally { db.close(); }
}

function getLegacy() {
  return globalThis.localStorage.getItem(LEGACY_KEY);
}

export async function hasPrivateVault(): Promise<boolean> {
  return Boolean(await transact('readonly', store => store.get(KEY)) ?? getLegacy());
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const crypto = webCrypto();
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:ITERATIONS, hash:'SHA-256'}, material, {name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
}
function toBase64(bytes: Uint8Array) {
  let out = '';
  for(let i=0;i<bytes.length;i+=8192) out += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(out);
}
function fromBase64(value: string) {
  return Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
}
function isOctets(x: unknown, length: number): x is number[] {
  return Array.isArray(x) && x.length === length && x.every(value => Number.isInteger(value) && value >= 0 && value <= 255);
}
export async function writePrivateVault(snapshot: Snapshot, password: string, createOnly = false) {
  if (password.length < 12) throw new Error('Escolha uma senha de pelo menos 12 caracteres.');
  const crypto = webCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(password, salt);
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, new TextEncoder().encode(JSON.stringify(snapshot)));
  const envelope: Envelope = {version:1,salt:Array.from(salt),iv:Array.from(iv),ciphertext:toBase64(new Uint8Array(cipher))};
  await transact('readwrite', store => createOnly ? store.add(envelope, KEY) : store.put(envelope, KEY));
}
export async function openPrivateVault(password: string): Promise<Snapshot> {
  const stored = await transact('readonly', store => store.get(KEY));
  const legacy = stored == null ? getLegacy() : null;
  if (stored == null && !legacy) throw new Error('Nenhuma base salva neste navegador.');
  const envelope = (stored ?? JSON.parse(legacy!)) as Envelope;
  if (envelope.version !== 1 || !isOctets(envelope.salt, 16) || !isOctets(envelope.iv, 12) || typeof envelope.ciphertext !== 'string') throw new Error('Cofre inválido.');
  const key = await derive(password, Uint8Array.from(envelope.salt));
  let plain: ArrayBuffer;
  try { plain = await webCrypto().subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(envelope.iv)}, key, fromBase64(envelope.ciphertext)); }
  catch { throw new Error('Senha incorreta ou arquivo local corrompido.'); }
  const snapshot = JSON.parse(new TextDecoder().decode(plain)) as Snapshot;
  const dataset = validatePrivateDataset(snapshot.dataset);
  const ids = new Set(dataset.students.map(student => student.id));
  if (!Array.isArray(snapshot.entries) || snapshot.entries.some(entry =>
    !entry || !ids.has(entry.studentId) || !Number.isInteger(entry.year) ||
    !['id','moduleId','title','status','updatedAt'].every(key => typeof entry[key as keyof WorkspaceEntry] === 'string') ||
    !entry.values || typeof entry.values !== 'object' || Array.isArray(entry.values) ||
    Object.values(entry.values).some(value => typeof value !== 'string')
  )) throw new Error('Registros locais inválidos.');
  if (legacy) {
    try {
      await transact('readwrite', store => store.add(envelope, KEY));
      if (getLegacy() === legacy) globalThis.localStorage.removeItem(LEGACY_KEY);
    } catch (error) {
      if ((error as DOMException)?.name !== 'ConstraintError') throw error;
      return openPrivateVault(password);
    }
  }
  return {dataset,entries:snapshot.entries};
}
export async function removePrivateVault() {
  globalThis.localStorage.removeItem(LEGACY_KEY);
  await transact('readwrite', store => store.delete(KEY));
}
