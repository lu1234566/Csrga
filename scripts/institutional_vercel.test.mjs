import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {institutionalVercel} from './institutional_vercel.mjs';
const base=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
test('configura sessão institucional sem carregar o convite nem validar acesso por link',()=>{
 const before=structuredClone(base);
 const out=institutionalVercel(base,'homologacao-institucional');
 assert.deepEqual(base,before);
 assert.equal(out.rewrites,undefined);
 const headers=Object.fromEntries(out.headers[0].headers.map(h=>[h.key,h.value]));
 assert.equal(headers['Cache-Control'],'no-store');
 assert.equal(headers['Cross-Origin-Opener-Policy'],'same-origin-allow-popups');
 assert.match(headers['Content-Security-Policy'],/frame-src https:\/\/homologacao-institucional\.firebaseapp\.com/);
 assert.match(headers['Content-Security-Policy'],/https:\/\/us-central1-homologacao-institucional\.cloudfunctions\.net/);
 assert.doesNotMatch(headers['Content-Security-Policy'],/https:\/\/\*/);
});
test('rejeita emulador, origens externas e valores ambíguos',()=>{
 for(const value of ['demo-mentoria360','https://outro.test','ok1234; frame-src *',undefined]) assert.throws(()=>institutionalVercel(base,value));
});
