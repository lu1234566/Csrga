import {collection,getDocsFromServer,Timestamp,type Firestore} from 'firebase/firestore';
import {BACKUP_COLLECTIONS,BACKUP_FORMAT,validateBackup,type BackupDocument,type BackupSnapshot} from './sharedBackup';
import {canonical} from './sharedStore';

/** Os documentos do app usam JSON; o sinal técnico guarda Timestamp do servidor. Não perder tipos silenciosamente. */
export function encodeBackupValue(value:unknown):unknown{
 if(value instanceof Timestamp)return {$mentoriaTimestamp:[value.seconds,value.nanoseconds]};
 if(value===null||typeof value==='string'||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value)))return value;
 if(Array.isArray(value))return value.map(encodeBackupValue);
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)){
  if(Object.hasOwn(value,'$mentoriaTimestamp'))throw new Error('Campo reservado no backup.');
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,encodeBackupValue(v)]));
 }
 throw new Error('Tipo de campo não suportado no backup. Nenhuma cópia foi gerada.');
}
async function readPass(db:Firestore){
 const result:BackupDocument[]=[];
 for(const name of BACKUP_COLLECTIONS){
  const snap=await getDocsFromServer(collection(db,name));
  if(snap.metadata.hasPendingWrites||snap.metadata.fromCache)throw new Error('Aguarde a confirmação das gravações e a conexão ao servidor.');
  for(const d of snap.docs)result.push({path:d.ref.path,data:encodeBackupValue(d.data()) as Record<string,unknown>});
 }
 return result.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
export async function captureBackup(db:Firestore,databaseId:string):Promise<BackupSnapshot>{
 const first=await readPass(db), second=await readPass(db);
 if(canonical(first)!==canonical(second))throw new Error('A base mudou durante a cópia. Combine uma pausa nas edições da equipe e tente novamente.');
 return validateBackup({format:BACKUP_FORMAT,projectId:db.app.options.projectId??'',databaseId,capturedAt:new Date().toISOString(),documents:second});
}
