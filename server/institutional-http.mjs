import read from '../functions/institutional-read.cjs';
import registration from '../functions/student-registration.cjs';

export class RequestError extends Error {
  constructor(code,message) { super(message); this.code=code; }
}
const errors={
  'invalid-argument':400,'unauthenticated':401,'permission-denied':403,'already-exists':409,
  'failed-precondition':409,'resource-exhausted':429,
};
const fail = (code,message) => {throw new RequestError(code,message)};
const reply=(data,status)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff',
}});
const MAX_BYTES=2_000_000;
async function parse(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))
    fail('invalid-argument','Tipo de conteúdo inválido.');
  if (Number(request.headers.get('Content-Length'))>MAX_BYTES) fail('resource-exhausted','Pedido muito grande.');
  const reader=request.body?.getReader();
  if(!reader) fail('invalid-argument','Pedido vazio.');
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let length=0,raw='';
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if (done) break;
      length+=value.byteLength;
      if (length>MAX_BYTES){void reader.cancel().catch(()=>{});fail('resource-exhausted','Pedido muito grande.');}
      raw+=decoder.decode(value,{stream:true});
    }
    const data=JSON.parse(raw+decoder.decode());
    if(!data||typeof data!=='object'||Array.isArray(data)) fail('invalid-argument','Pedido inválido.');
    return data;
  } catch (error) {
    if(error instanceof RequestError)throw error;
    fail('invalid-argument','JSON inválido.');
  }
}
export function institutionalHttp({verify,db,timestamp,origin}) {
  const readInstitutional=read.readHandler(db,RequestError,timestamp);
  const register=registration.registrationHandler(db,RequestError,timestamp);
  return async request=>{
    if(request.method!=='POST')return reply({error:{code:'method-not-allowed'}},405);
    try{
      if(request.headers.get('Origin')!==origin) fail('permission-denied','Origem não autorizada.');
      const token=/^Bearer ([\w.-]{20,12000})$/.exec(request.headers.get('Authorization')||'')?.[1];
      if(!token)fail('unauthenticated','Faça login institucional.');
      let identity;
      try { identity=await verify(token); }
      catch { fail('unauthenticated','Sessão inválida ou expirada.'); }
      if(!identity?.uid)fail('unauthenticated','Sessão inválida ou expirada.');
      const data=await parse(request);
      const result=data.action==='register-students'
        ? await register({auth:{uid:identity.uid,token:identity},data})
        : await readInstitutional({auth:{uid:identity.uid,token:identity},data});
      return reply({result},200);
    }catch(error){
      if(error instanceof RequestError&&errors[error.code])return reply({error:{code:error.code,message:error.message}},errors[error.code]);
      return reply({error:{code:'unavailable',message:'Serviço temporariamente indisponível.'}},503);
    }
  };
}
