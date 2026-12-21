/** Executar com bun. Somente emulador local e projeto demo-* vazio, sem acesso a produção. */
import {readFile} from 'node:fs/promises';
import {decryptBackup,backupCounts,BACKUP_COLLECTIONS} from '../src/lib/sharedBackup';
import {canonical} from '../src/lib/sharedStore';
const host=process.env.FIRESTORE_EMULATOR_HOST??'';
const [file,project]=process.argv.slice(2);
if(!/^(127\.0\.0\.1|localhost):\d+$/.test(host)||!/^demo-[a-z0-9-]+$/.test(project??'')||!file)
 throw new Error('Uso: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 bun scripts/rehearse_backup.ts arquivo.m360backup demo-recuperacao');
const password=process.env.MENTORIA_BACKUP_PASSWORD;if(!password)throw new Error('Forneça MENTORIA_BACKUP_PASSWORD em sessão privada.');
const backup=await decryptBackup(await readFile(file,'utf8'),password);
const root='http://'+host+'/v1/projects/'+project+'/databases/(default)/documents';
const headers={Authorization:'Bearer owner','Content-Type':'application/json'};
function value(v:unknown):unknown{
 if(v===null)return {nullValue:null};if(typeof v==='string')return {stringValue:v};if(typeof v==='boolean')return {booleanValue:v};
 if(typeof v==='number')return Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v};
 if(Array.isArray(v))return {arrayValue:{values:v.map(value)}};
 if(v&&typeof v==='object'){
  const o=v as Record<string,unknown>;
  if(Object.keys(o).length===1&&Array.isArray(o.$mentoriaTimestamp)){
   const [sec,nano]=o.$mentoriaTimestamp as number[];
   return {timestampValue:new Date(sec*1000).toISOString().slice(0,19)+'.'+String(nano).padStart(9,'0')+'Z'};
  }
  return {mapValue:{fields:Object.fromEntries(Object.entries(o).map(([k,x])=>[k,value(x)]))}};
 }
 throw new Error('Tipo inválido no backup.');
}
async function list(name:string){
 const out:Record<string,unknown>[]=[];let next='';
 do{const r=await fetch(root+'/'+name+'?pageSize=300'+(next?'&pageToken='+encodeURIComponent(next):''),{headers});
  if(!r.ok)throw new Error('Falha de leitura no emulador: '+name);
  const j=await r.json() as {documents?:Record<string,unknown>[];nextPageToken?:string};out.push(...(j.documents??[]));next=j.nextPageToken??'';
 }while(next);return out;
}
for(const c of BACKUP_COLLECTIONS)if((await list(c)).length)throw new Error('O destino de ensaio não está vazio; nenhuma gravação foi realizada.');
const docs=[...backup.documents].sort((a,b)=>Number(a.path==='meta/dataset')-Number(b.path==='meta/dataset'));
for(const d of docs){
 const path=d.path.split('/').map(encodeURIComponent).join('/');
 const r=await fetch(root+'/'+path+'?currentDocument.exists=false',{method:'PATCH',headers,body:JSON.stringify({fields:Object.fromEntries(Object.entries(d.data).map(([k,v])=>[k,value(v)]))})});
 if(!r.ok)throw new Error('Ensaio interrompido. Use um novo projeto demo-* vazio para repetir.');
}
function decode(v:Record<string,unknown>):unknown{
 if('nullValue' in v)return null;
 if('stringValue' in v)return v.stringValue;
 if('booleanValue' in v)return v.booleanValue;
 if('integerValue' in v)return Number(v.integerValue);
 if('doubleValue' in v)return Number(v.doubleValue);
 if('timestampValue' in v){const t=String(v.timestampValue),fraction=t.match(/\.(\d+)Z$/)?.[1]??'';
  return {$mentoriaTimestamp:[Math.floor(Date.parse(t)/1000),Number(fraction.padEnd(9,'0'))]};}
 if('arrayValue' in v)return ((v.arrayValue as {values?:Record<string,unknown>[]}).values??[]).map(decode);
 if('mapValue' in v)return Object.fromEntries(Object.entries((v.mapValue as {fields?:Record<string,Record<string,unknown>>}).fields??{}).map(([k,x])=>[k,decode(x)]));
 throw new Error('Tipo restaurado inesperado.');
}
const expected=backupCounts(backup),byPath=new Map(backup.documents.map(d=>[d.path,d.data]));
for(const c of BACKUP_COLLECTIONS){
 const actual=await list(c);
 if(actual.length!==expected[c])throw new Error('Contagem divergente na restauração: '+c);
 for(const doc of actual){
  const path=String(doc.name).split('/').slice(-2).join('/');
  const decoded=Object.fromEntries(Object.entries(doc.fields as Record<string,Record<string,unknown>>??{}).map(([k,v])=>[k,decode(v)]));
  if(!byPath.has(path)||canonical(decoded)!==canonical(byPath.get(path)))throw new Error('Conteúdo divergente na restauração: '+c);
 }
}
console.log('Ensaio concluído: '+docs.length+' documentos restaurados com contagens e conteúdo conferidos; produção intocada.');
