// Test-only TCP runner for the actual Firebase callable wrappers. No real project or remote endpoint.
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const express = require('express');
async function main() {
  if (!/^(?:127\.0\.0\.1|localhost):8080$/.test(process.env.FIRESTORE_EMULATOR_HOST || '') ||
      !/^(?:127\.0\.0\.1|localhost):9099$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST || '')){
    throw new Error('Emuladores de Auth e Firestore locais obrigatórios.');
  }
  process.env.GCLOUD_PROJECT='demo-mentoria360';
  process.env.FIREBASE_CONFIG=JSON.stringify({projectId:'demo-mentoria360'});
  process.env.FIRESTORE_DATABASE_ID='(default)';
  const {readInstitutional,registerInstitutionalStudents}=require('./index.cjs');
  const app=express();
  if(process.env.MENTORIA_TEST_TRANSPORT==='vercel'){
    const {institutionalHttp}=await import('../server/institutional-http.mjs');
    const {getAuth}=require('firebase-admin/auth');
    const {getFirestore,FieldValue}=require('firebase-admin/firestore');
    const handler=institutionalHttp({
      db:getFirestore(),origin:'http://127.0.0.1:4174',
      verify:token=>getAuth().verifyIdToken(token),timestamp:()=>FieldValue.serverTimestamp(),
    });
    app.all('/api/institutional',async(req,res)=>{
      const headers=new Headers(req.headers);
      const request=new Request('http://127.0.0.1:4174/api/institutional',{
        method:req.method,headers,...(req.method==='POST'?{body:req,duplex:'half'}:{}),
      });
      const response=await handler(request);
      res.status(response.status).set(Object.fromEntries(response.headers))
        .send(Buffer.from(await response.arrayBuffer()));
    });
  }
  app.use(express.json());
  const origin='/demo-mentoria360/us-central1/';
  app.all(origin+'readInstitutional',readInstitutional);
  app.all(origin+'registerInstitutionalStudents',registerInstitutionalStudents);
  const server=app.listen(5002,'127.0.0.1');
  await once(server,'listening');
  const child=spawn('bun',['x','playwright','test','-c','playwright.institutional.config.ts'],{stdio:'inherit'});
  try {
    const [code]=await once(child,'exit');
    process.exitCode=code??1;
  } finally {
    server.closeAllConnections();server.close();
    const { deleteApp,getApp }=require('firebase-admin/app');
    await deleteApp(getApp());
  }
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
