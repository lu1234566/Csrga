import { gunzipSync } from 'fflate';
import { readPrivateBase } from './privateImport';
import type { HubDataset } from '../types/pedagogical';

export const privateLinkMode = import.meta.env.VITE_PRIVATE_LINK_MODE === 'true';
const aad = new TextEncoder().encode('mentoria360-link-v1');
const MAX_CIPHER_BYTES = 15_000_000;
export function parseLinkKey(fragment:string):Uint8Array<ArrayBuffer>|null {
  const match=fragment.match(/^#acesso=([A-Za-z0-9_-]{43})$/);
  if(!match)return null;
  try{
    const value=atob(match[1].replace(/-/g,'+').replace(/_/g,'/')+'=');
    if(value.length!==32)return null;
    // Reject noncanonical encodings of the same key.
    if(btoa(value).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==match[1])return null;
    return Uint8Array.from(value,c=>c.charCodeAt(0));
  }catch{return null;}
}

export async function decryptLinkSnapshot(cipher:Uint8Array<ArrayBuffer>,secret:Uint8Array<ArrayBuffer>):Promise<HubDataset>{
  if(cipher.length<12+16||cipher.length>MAX_CIPHER_BYTES||secret.length!==32)throw new Error('Base inválida.');
  const key=await crypto.subtle.importKey('raw',secret,{name:'AES-GCM'},false,['decrypt']);
  const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:cipher.slice(0,12),additionalData:aad},key,cipher.slice(12));
  const bytes=gunzipSync(new Uint8Array(decrypted));
  if(bytes.length>15_000_000)throw new Error('Base inválida.');
  const buffer=new Uint8Array(bytes.length);buffer.set(bytes);
  return readPrivateBase(new File([buffer.buffer],'base.json'));
}

export async function openLinkSnapshot(secret:Uint8Array<ArrayBuffer>):Promise<HubDataset>{
  if(!globalThis.isSecureContext)throw new Error('HTTPS necessário.');
  const response=await fetch('/privado.cipher',{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw new Error('Base indisponível.');
  return decryptLinkSnapshot(new Uint8Array(await response.arrayBuffer()),secret);
}
