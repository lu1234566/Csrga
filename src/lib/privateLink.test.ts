import { test, expect } from 'bun:test';
import { gzipSync } from 'fflate';
import { decryptLinkSnapshot, parseLinkKey } from './privateLink';
import { syntheticPrivateBase } from './syntheticPrivateFixture';

test('invitation accepts only 256 bit canonical keys and decrypts authenticated synthetic data',async()=>{
  const secret=crypto.getRandomValues(new Uint8Array(32));
  const raw=btoa(String.fromCharCode(...secret)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  expect(parseLinkKey('#acesso='+raw)).toEqual(secret);
  expect(parseLinkKey('#acesso=short')).toBeNull();
  expect(parseLinkKey('?acesso='+raw)).toBeNull();
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.importKey('raw',secret,{name:'AES-GCM'},false,['encrypt']);
  const packed=gzipSync(new TextEncoder().encode(JSON.stringify({format:'mentoria360-local-v2',dataset:syntheticPrivateBase()})));
  const input=new Uint8Array(packed.length);input.set(packed);
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('mentoria360-link-v1')},key,input));
  const cipher=new Uint8Array(12+encrypted.length);cipher.set(iv);cipher.set(encrypted,12);
  expect((await decryptLinkSnapshot(cipher,secret)).students[0].fullName).toBe('Pessoa Fictícia');
  await expect(decryptLinkSnapshot(cipher,crypto.getRandomValues(new Uint8Array(32)))).rejects.toThrow();
  cipher[cipher.length-1]^=1;
  await expect(decryptLinkSnapshot(cipher,secret)).rejects.toThrow();
});
