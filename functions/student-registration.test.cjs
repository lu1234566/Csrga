const assert=require('node:assert/strict');
const { test }=require('node:test');
const { randomUUID }=require('node:crypto');
const { registrationHandler }=require('./student-registration.cjs');
const identity={uid:'staff-test',token:{email:'staff@school.test',email_verified:true,firebase:{sign_in_provider:'google.com'}}};
const row=(ra, name='Estudante sintético', email='')=>({ input:{name,ra,email,classCode:'1MIN1',year:'2027',stage:'',status:'ativo',interests:'',clubs:'',olympiads:''} });
class TestError extends Error {constructor(code,msg){super(msg);this.code=code;}}
function setup(role='coordenacao') {
  const data=new Map([['staff_profiles/staff-test',{active:true,role,email:'staff@school.test'}],['institution/policy',{domain:'school.test'}]]);
  let ids=0;
  const db={
    doc:path=>({path}),
    collection:path=>({limit:()=>({query:path}),doc:()=>({path:path+'/'+ ++ids})}),
    runTransaction:async cb=>{
      const writes=new Map();
      const result=await cb({
        get:async ({path,query})=>{
          if(query){const docs=[...data].filter(([k])=>k.startsWith(query+'/')).map(([,v])=>({data:()=>v}));return {size:docs.length,docs};}
          return {exists:data.has(path),data:()=>data.get(path)};
        },
        create:({path},value)=>{ assert(!data.has(path)&&!writes.has(path));writes.set(path,value); },
        set:({path},value)=>writes.set(path,value),
      });
      for(const [k,v] of writes)data.set(k,v);
      return result;
    }
  };
  const execute=registrationHandler(db,TestError,()=>new Date());
  const request=(rows,requestId=randomUUID(),auth=identity,source='batch')=>execute({auth,data:{rows,source,requestId}});
  return {request,data};
}
const hasCode=code=>e=>e.code===code;
test('anônimo, perfil docente e provedor diferente não escrevem',async()=>{
  const {request,data}=setup('professor');
  await assert.rejects(request([row('TEST-0001')],randomUUID(),null),hasCode('unauthenticated'));
  await assert.rejects(request([row('TEST-0001')]),hasCode('permission-denied'));
  const coord=setup();
  await assert.rejects(coord.request([row('TEST-0001')],randomUUID(),{...identity,token:{...identity.token,email_verified:false}}),hasCode('permission-denied'));
  assert.equal(data.size,2);
});
test('grava identidade normalizada, recibo e auditoria e torna repetição idempotente',async()=>{
  const {request,data}=setup();const id=randomUUID();
  const rows=[row('test-0001','  Estudante  Sintético  ',' TEST@SCHOOL.TEST ')];
  assert.deepEqual(await request(rows,id),{count:1});
  assert.deepEqual(await request(rows,id),{count:1});
  assert.equal([...data.keys()].filter(x=>x.startsWith('students/')).length,1);
  assert.equal([...data.keys()].filter(x=>x.startsWith('audit_logs/')).length,1);
  const s=[...data].find(([k])=>k.startsWith('students/'))[1];
  assert.equal(s.raCode,'TEST-0001');assert.equal(s.institutionalEmail,'test@school.test');
  await assert.rejects(request([row('TEST-0002')],id),hasCode('failed-precondition'));
});
test('lote com duplicidade normalizada ou estrutura inválida não grava parcialmente',async()=>{
  const {request,data}=setup();
  await assert.rejects(request([row('ABCD'),row('JKLM','estudante sintetico')]),hasCode('already-exists'));
  await assert.rejects(request([row('ABCD'),null]),hasCode('invalid-argument'));
  await assert.rejects(request([row('ABCD'),row('ABCD','Outro')]),hasCode('already-exists'));
  assert.equal(data.size,2);
});
