// Integração SDK/Firestore/Authentication real no emulador, sem navegador nem dados reais.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { SharedSync } from '../src/lib/sharedSync';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { historicalCandidates, initialHistoryDraft, makeReviewedHistory } from '../src/lib/historicalReview';
import type { AuditLog } from '../src/types/pedagogical';
import { applyDatasetChanges } from '../src/lib/sharedStore';

const projectId='demo-mentoria360';
const emulator=(key:string,port:number)=>{
  const value=process.env[key]||'';
  assert.match(value,new RegExp('^(127\\.0\\.0\\.1|localhost):'+port+'$'),'Execute somente em emuladores locais');
};
emulator('FIRESTORE_EMULATOR_HOST',8080);
emulator('FIREBASE_AUTH_EMULATOR_HOST',9099);
const date='2026-12-20';
const base=syntheticPrivateBase(),student=base.students[0];
base.legacyLinks=[{id:'doc-ficticio',studentId:student.id,classCode:student.classCode,category:'College Meeting',title:'Documento fictício',googleDocUrl:'https://docs.google.com/document/d/DEMO123/edit',migratedAt:date}];
base.documentSnapshots=[{linkId:'doc-ficticio',studentId:student.id,documentId:'DEMO123',checkedAt:date,status:'read',identity:'title_match',title:'Documento fictício',text:'Relato fictício original',dateMentions:[],hasContent:true}];
base.sourceRows=[{studentId:student.id,sheet:'Demo',row:2,fields:[{cell:'B2',label:'E E',value:'Tema fictício',link:''}]}];
const states=await Promise.all(['ana','bia'].map(async name=>{
  const email=name+'@escola.test';
  const res=await fetch('http://127.0.0.1:8080/v1/projects/'+projectId+'/databases/(default)/documents/staff/'+email,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:{email:{stringValue:email},name:{stringValue:name},active:{booleanValue:true}}})});
  assert.equal(res.ok,true);
  const app=initializeApp({apiKey:'demo-key',projectId,authDomain:projectId+'.firebaseapp.com',appId:'1:0000000000:web:demo'},name);
  const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  const credential=GoogleAuthProvider.credential(JSON.stringify({sub:'fake-'+name,email,email_verified:true,name}));
  const user=(await signInWithCredential(auth,credential)).user;
  const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);
  const sync=new SharedSync(db,user.uid,{onStatus:()=>{},onFatal:message=>{throw new Error(message)}});
  return {app,db,user,sync};
}));
let [ana,bia]=states;
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
try {
  assert.equal(await ana.sync.start(),null);
  await ana.sync.importAll({dataset:base,entries:[]});
  let other=(await bia.sync.start())!.dataset;
  bia.sync.onRemote(changes=>{other=applyDatasetChanges(other,changes,bia.sync.context)});
  const candidate=historicalCandidates(base).find(c=>c.kind==='document')!;
  const save=async(state:typeof ana)=>{
    const draft={...initialHistoryDraft(candidate),identityConfirmed:true,reviewed:true,summary:'Resumo conferido por '+state.user.email,unknownDate:true};
    const item=makeReviewedHistory(candidate,draft,{uid:state.user.uid,name:state.user.email!},date);
    const audit:AuditLog={id:'audit-review-'+state.user.uid,actorUid:state.user.uid,actorName:'Coordenação fictícia',actorRole:'coordenacao',action:'ORIGEM_HISTORICA_REVISADA',targetType:'timeline_record',targetId:item.record.id,details:'Revisão fictícia',timestamp:date};
    return state.sync.createReviewedHistory(item,audit);
  };
  const results=await Promise.allSettled([save(ana),save(bia)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(results.filter(x=>x.status==='rejected').length,1);
  const rows=await getDocs(collection(ana.db,'timeline_records'));
  assert.equal(rows.size,1);
  assert.equal((await getDocs(collection(ana.db,'audit_logs'))).size,1);
  for(let i=0;i<60&&!other.timelineRecords.length;i++)await pause(100);
  assert.equal(other.timelineRecords.length,1);
  assert.equal(other.timelineRecords[0].summary,rows.docs[0].data().summary);
  assert.equal(other.documentSnapshots![0].text,base.documentSnapshots![0].text);
  const project=historicalCandidates(other).find(c=>c.kind==='project')!;
  const item=makeReviewedHistory(project,{...initialHistoryDraft(project),identityConfirmed:true,reviewed:true},{uid:bia.user.uid,name:'Bia fictícia'},date);
  await bia.sync.createReviewedHistory(item,{id:'audit-project-'+bia.user.uid,actorUid:bia.user.uid,actorName:'Bia fictícia',actorRole:'coordenacao',action:'ORIGEM_HISTORICA_REVISADA',targetType:'academic_milestone',targetId:item.record.id,details:'Revisão fictícia',timestamp:date});
  assert.equal((await getDocs(collection(ana.db,'academic_milestones'))).size,1);
  assert.equal((await getDoc(doc(ana.db,'meta','dataset'))).exists(),true);
  console.log('OK: uma revisão concorrente, uma auditoria, sincronização remota, projeto e origem preservada.');
} finally {
  for(const state of states) {state.sync.stop();await deleteApp(state.app);}
}
