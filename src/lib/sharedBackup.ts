/** Backup portátil dos documentos da base, sem credenciais nem cache do Firebase. */
import {AUDIT_COLLECTION,LISTENED_COLLECTIONS,META_PATH,SHARED_FORMAT} from './sharedStore';
export const BACKUP_COLLECTIONS=[...LISTENED_COLLECTIONS,AUDIT_COLLECTION,'staff'];
export const BACKUP_FORMAT='mentoria360-backup-v1';
const ITERATIONS=600_000;
export type BackupDocument={path:string;data:Record<string,unknown>};
export type BackupSnapshot={format:typeof BACKUP_FORMAT;projectId:string;databaseId:string;capturedAt:string;documents:BackupDocument[]};
type Envelope={format:'mentoria360-backup-encrypted-v1';salt:number[];iv:number[];ciphertext:string};
const octets=(v:unknown,n:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255);
function base64(v:Uint8Array){let s='';for(let i=0;i<v.length;i+=8192)s+=String.fromCharCode(...v.subarray(i,i+8192));return btoa(s);}
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export function validateBackup(input:unknown):BackupSnapshot{
 const s=input as BackupSnapshot;
 if(!s||s.format!==BACKUP_FORMAT||typeof s.projectId!=='string'||!s.projectId||typeof s.databaseId!=='string'||!s.databaseId||
  typeof s.capturedAt!=='string'||!Number.isFinite(Date.parse(s.capturedAt))||!Array.isArray(s.documents))throw new Error('Formato de backup inválido.');
 const seen=new Set<string>();
 for(const row of s.documents){
  if(!row||typeof row.path!=='string'||row.path.split('/').length!==2||!row.path.split('/')[1]||!BACKUP_COLLECTIONS.includes(row.path.split('/')[0])||
   seen.has(row.path)||!row.data||typeof row.data!=='object'||Array.isArray(row.data))throw new Error('Documento inválido ou duplicado no backup.');
  seen.add(row.path);
 }
 if(s.documents.find(r=>r.path===META_PATH)?.data.format!==SHARED_FORMAT)throw new Error('Backup sem marcador de base pronta.');
 return s;
}
export function backupCounts(s:BackupSnapshot){
 return Object.fromEntries(BACKUP_COLLECTIONS.map(c=>[c,s.documents.filter(r=>r.path.startsWith(c+'/')).length]));
}
export async function encryptBackup(s:BackupSnapshot,password:string):Promise<string>{
 validateBackup(s);
 if(password.length<16)throw new Error('Use uma senha exclusiva com pelo menos 16 caracteres.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),new TextEncoder().encode(JSON.stringify(s)));
 const envelope:Envelope={format:'mentoria360-backup-encrypted-v1',salt:[...salt],iv:[...iv],ciphertext:base64(new Uint8Array(cipher))};
 return JSON.stringify(envelope);
}
export async function decryptBackup(file:string,password:string):Promise<BackupSnapshot>{
 let e:Envelope;
 try{e=JSON.parse(file);}catch{throw new Error('O arquivo não é um backup cifrado do Mentoria360.');}
 if(!e||e.format!=='mentoria360-backup-encrypted-v1'||!octets(e.salt,16)||!octets(e.iv,12)||typeof e.ciphertext!=='string')throw new Error('Formato de backup inválido.');
 let plain:ArrayBuffer;
 try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(e.iv)},await key(password,Uint8Array.from(e.salt)),Uint8Array.from(atob(e.ciphertext),c=>c.charCodeAt(0)));}
 catch{throw new Error('Senha incorreta ou backup alterado/corrompido.');}
 return validateBackup(JSON.parse(new TextDecoder().decode(plain)));
}
