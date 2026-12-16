import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { Firestore, FieldValue } from '@google-cloud/firestore';
import { GoogleAuth, IdentityPoolClient } from 'google-auth-library';
import { getVercelOidcToken } from '@vercel/oidc';
import { institutionalHttp } from '../server/institutional-http.mjs';

let handler;
function configure() {
  const {MENTORIA_FIREBASE_PROJECT:projectId,MENTORIA_ORIGIN:origin,GCP_PROJECT_NUMBER:number,
    GCP_WIF_POOL:pool,GCP_WIF_PROVIDER:provider,GCP_ROSTER_ACCOUNT:account}=process.env;
  if(process.env.VERCEL_ENV!=='production'||process.env.MENTORIA_INSTITUTIONAL_API!=='true'||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId||'')||projectId.startsWith('demo-')||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin||'')||!/^\d{6,20}$/.test(number||'')||
    !/^[a-z0-9-]{4,32}$/.test(pool||'')||!/^[a-z0-9-]{4,32}$/.test(provider||'')||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]@[^@]+\.iam\.gserviceaccount\.com$/.test(account||'')||
    !account.endsWith('@'+projectId+'.iam.gserviceaccount.com')||
    process.env.FIRESTORE_EMULATOR_HOST||process.env.FIREBASE_AUTH_EMULATOR_HOST)throw new Error('Unavailable');
  const ext=new IdentityPoolClient({
    audience:'//iam.googleapis.com/projects/'+number+'/locations/global/workloadIdentityPools/'+pool+'/providers/'+provider,
    subject_token_type:'urn:ietf:params:oauth:token-type:jwt',token_url:'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url:'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+account+':generateAccessToken',
    scopes:['https://www.googleapis.com/auth/datastore'],
    subject_token_supplier:{getSubjectToken:()=>getVercelOidcToken()},
  });
  const auth=new GoogleAuth({authClient:ext,projectId});
  const db=new Firestore({projectId,auth,preferRest:true});
  // Verifies a Firebase-signed ID token for this project; role/revocation of access is checked against Firestore every request.
  const app=getApps().find(a=>a.name==='mentoria-vercel')??initializeApp({projectId},'mentoria-vercel');
  return institutionalHttp({db,origin,verify:token=>getAuth(app).verifyIdToken(token),timestamp:()=>FieldValue.serverTimestamp()});
}
async function route(request) {
  try {
    handler??=configure();
    return await handler(request);
  }catch{
    return Response.json({error:{code:'unavailable',message:'Serviço institucional ainda indisponível.'}},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}

export default {fetch:route};
