import { beforeEach, test, expect } from 'bun:test';
import { IDBFactory } from 'fake-indexeddb';
import { syntheticPrivateBase } from './syntheticPrivateFixture';
import { hasPrivateVault, openPrivateVault, removePrivateVault, writePrivateVault } from './privateVault';

const LEGACY='mentoria360_private_vault_v1';
const PASSWORD='senha-ficticia-forte';
let values: Map<string,string>;
const snapshot = () => ({dataset:syntheticPrivateBase(),entries:[]});
beforeEach(() => {
  values = new Map();
  Object.defineProperty(globalThis,'indexedDB',{value:new IDBFactory(),configurable:true});
  Object.defineProperty(globalThis,'localStorage',{value:{
    getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>values.set(key,value),
    removeItem:(key:string)=>values.delete(key),
  },configurable:true});
});
function getEnvelope(): Promise<Record<string,unknown>>{
  return new Promise(resolve=>{
    const req = indexedDB.open('mentoria360_private_vault_v2',1);
    req.onsuccess = () => {
      const db=req.result;
      const tx=db.transaction('encrypted','readonly');
      const row=tx.objectStore('encrypted').get('snapshot');
      tx.oncomplete=()=>{db.close();resolve(row.result);};
    };
  });
}
test('stores ciphertext only, round trips and rejects a wrong password', async () => {
  expect(await hasPrivateVault()).toBe(false);
  await writePrivateVault(snapshot(),PASSWORD);
  const envelope=await getEnvelope();
  expect(typeof envelope.ciphertext).toBe('string');
  expect(JSON.stringify(envelope)).not.toContain('Pessoa Fictícia');
  expect(values.size).toBe(0);
  await expect(openPrivateVault('senha-incorreta')).rejects.toThrow('Senha incorreta');
  expect(await openPrivateVault(PASSWORD)).toEqual(snapshot());
  await removePrivateVault();
  expect(await hasPrivateVault()).toBe(false);
});
test('migrates only after successful decryption, preserving wrong-password legacy copies', async () => {
  await writePrivateVault(snapshot(), PASSWORD);
  const original=await getEnvelope();
  await removePrivateVault();
  values.set(LEGACY,JSON.stringify(original));
  await expect(openPrivateVault('senha-incorreta')).rejects.toThrow('Senha incorreta');
  expect(values.has(LEGACY)).toBe(true);
  expect(await openPrivateVault(PASSWORD)).toEqual(snapshot());
  expect(values.has(LEGACY)).toBe(false);
  expect(await getEnvelope()).toEqual(original);
});
