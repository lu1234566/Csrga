import assert from 'node:assert/strict';
import { test } from 'node:test';
import { institutionalHttp } from './institutional-http.mjs';
import remoteRoute from '../api/institutional.mjs';
const origin='https://mentoria.example.test';
function request({method='POST',source=origin,token='synthetic-valid-token-owner',body='{"action":"session"}'}={}){
  return new Request(origin+'/api/institutional',{
    method,headers:{Origin:source,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    ...(method==='POST'?{body}:{}),
  });
}
const tokenData={uid:'staff-test',email:'example@school.test',email_verified:true,firebase:{sign_in_provider:'google.com'}};
const auth=async token=>{ if(token!=='synthetic-valid-token-owner')throw Error('Bad token'); return tokenData; };
const db={doc:path=>({get:async()=>({data:()=>path.startsWith('institution/')?{domain:'school.test'}:
    {email:'example@school.test',role:'coordenacao',active:true}})})};
const handle=institutionalHttp({verify:auth,db,timestamp:()=>0,origin});
test('exige origem autorizada, método POST e token verificado',async()=>{
  assert.equal((await handle(request({method:'GET'}))).status,405);
  assert.equal((await handle(request({source:'https://outside.test'}))).status,403);
  assert.equal((await handle(request({token:null}))).status,401);
  assert.equal((await handle(request({token:'synthetic-invalid-credential'}))).status,401);
});
test('a política de servidor decide o perfil e o resultado não é armazenado em cache',async()=>{
  const res=await handle(request());
  assert.deepEqual(await res.json(),{result:{role:'coordenacao'}});
  assert.match(res.headers.get('Cache-Control'),/no-store/);
  const inactive=institutionalHttp({verify:auth,db:{doc:()=>({get:async()=>({data:()=>null})})},timestamp:()=>0,origin});
  assert.equal((await inactive(request())).status,403);
});
test('limita corpo, rejeita JSON inválido e deixa produção desligada por padrão',async()=>{
  assert.equal((await handle(request({body:'['}))).status,400);
  assert.equal((await handle(request({body:JSON.stringify({oversize:'x'.repeat(2_050_000)})}))).status,429);
  const response=await remoteRoute.fetch(request());
  assert.equal(response.status,503);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
});
