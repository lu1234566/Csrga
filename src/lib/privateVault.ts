import type { HubDataset } from '../types/pedagogical';
import type { WorkspaceEntry } from '../components/WorkspaceV2';
import { readPrivateBase } from './privateImport';

const STORAGE_KEY = 'mentoria360_private_vault_v1';
const ITERATIONS = 600_000;
type Snapshot = { dataset: HubDataset; entries: WorkspaceEntry[] };
type Envelope = { version: 1; salt: number[]; iv: number[]; ciphertext: string };
function storage() { return window.localStorage; }
function webCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error('O cofre requer um navegador com contexto HTTPS seguro.');
  return globalThis.crypto;
}
export function hasPrivateVault(): boolean {
  try { return !!storage().getItem(STORAGE_KEY); } catch { return false; }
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
function fromBase64(value:string) {
  return Uint8Array.from(atob(value), ch=>ch.charCodeAt(0));
}
export async function writePrivateVault(snapshot:Snapshot, password:string) {
  if(password.length<12)throw new Error('Escolha uma senha de pelo menos 12 caracteres.');
  const crypto=webCrypto();
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await derive(password,salt);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, new TextEncoder().encode(JSON.stringify(snapshot)));
  const envelope:Envelope={version:1,salt:Array.from(salt),iv:Array.from(iv),ciphertext:toBase64(new Uint8Array(cipher))};
  storage().setItem(STORAGE_KEY,JSON.stringify(envelope));
}
export async function openPrivateVault(password:string):Promise<Snapshot>{
  const raw=storage().getItem(STORAGE_KEY);
  if(!raw)throw new Error('Nenhuma base salva neste navegador.');
  const envelope=JSON.parse(raw) as Envelope;
  if(envelope.version!==1||envelope.salt?.length!==16||envelope.iv?.length!==12||typeof envelope.ciphertext!=='string')throw new Error('Cofre inválido.');
  const key=await derive(password,Uint8Array.from(envelope.salt));
  let plain:ArrayBuffer;
  try { plain=await webCrypto().subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(envelope.iv)},key,fromBase64(envelope.ciphertext)); }
  catch { throw new Error('Senha incorreta ou arquivo local corrompido.'); }
  const snapshot=JSON.parse(new TextDecoder().decode(plain)) as Snapshot;
  const dataset=await readPrivateBase(new File([JSON.stringify({format:'mentoria360-local-v2',dataset:snapshot.dataset})],'vault.json',{type:'application/json'}));
  if(!Array.isArray(snapshot.entries))throw new Error('Registros locais inválidos.');
  return {dataset,entries:snapshot.entries};
}
export function removePrivateVault(){storage().removeItem(STORAGE_KEY);}
