import { expect, test, type Page } from '@playwright/test';

const authOrigin='http://127.0.0.1:9099';
const project='demo-mentoria360';
const school='school.test';

async function seed(page:Page,name:string,authorized:boolean) {
  // The Auth emulator creates Google identities from fake provider claims. Never use real accounts here.
  const email=name+'@'+school;
  const idToken=JSON.stringify({sub:name,email,email_verified:true,displayName:name});
  const res=await page.request.post(authOrigin+'/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake-api-key',{
    data:{postBody:new URLSearchParams({id_token:idToken,providerId:'google.com'}).toString(),
      requestUri:'http://127.0.0.1:4174',returnSecureToken:true},
  });
  expect(res.ok()).toBeTruthy();
  const uid=(await res.json()).localId as string;
  const firestore='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/';
  const put=async (path:string,fields:Record<string,object>)=>{
    const reply=await page.request.patch(firestore+path,{headers:{Authorization:'Bearer owner'},data:{fields}});
    expect(reply.ok()).toBeTruthy();
  };
  await put('institution/policy',{domain:{stringValue:school}});
  if(authorized)await put('staff_profiles/'+uid,{
    email:{stringValue:email},role:{stringValue:'coordenacao'},active:{booleanValue:true},
  });
  return email;
}
async function signIn(page:Page,email:string) {
  await page.goto('/?conta-teste='+encodeURIComponent(email));
  await page.getByRole('button',{name:'Entrar com Google institucional'}).click();
}
const roster=async(page:Page)=>{
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:/Estudantes/}).click();
  return page.getByRole('region',{name:'Cadastro de estudantes'});
};
test('Google simulado, permissão, gravação individual e lote, leitura em outro navegador',async({page,browser})=>{
  const a=await seed(page,'coordenacao-a',true);
  const b=await seed(page,'coordenacao-b',true);
  const nope=await seed(page,'sem-perfil',false);
  await signIn(page,a);
  await expect(page.getByRole('button',{name:'Sair da conta Google'})).toBeVisible();
  const reg=await roster(page);
  await reg.getByRole('button',{name:'Adicionar estudante'}).click();
  await reg.getByLabel('Nome completo').fill('Estudante Sintético Firebase');
  await reg.getByLabel('RA',{exact:true}).fill('SYNC-TEST-01');
  await reg.getByLabel('Turma',{exact:true}).selectOption('1MIN1');
  await reg.getByRole('button',{name:'Confirmar cadastro'}).click();
  await expect(reg.getByRole('status')).toContainText('Gravação confirmada no servidor');
  await reg.getByRole('button',{name:'Importar lote'}).click();
  const csv='Nome completo;RA;E-mail institucional;Turma;Ano letivo;Etapa;Status;Áreas de interesse;Clubs;Olimpíadas\nLote Sintético Firebase;SYNC-TEST-02;;2MIN1;2027;DP;ativo;;;\n';
  await reg.getByLabel('Selecionar planilha').setInputFiles({name:'teste.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await reg.getByRole('button',{name:'Confirmar importação de 1 estudantes'}).click();
  await expect(reg.getByRole('status')).toContainText('Gravação confirmada no servidor');
  await page.getByRole('button',{name:'Sair da conta Google'}).click();
  const secondary=await browser.newContext();
  try {
    const second=await secondary.newPage();
    await signIn(second,b);
    await expect(second.getByRole('button',{name:'Sair da conta Google'})).toBeVisible();
    await roster(second);
    await expect(second.getByText('Estudante Sintético Firebase',{exact:true})).toBeVisible();
    await expect(second.getByText('Lote Sintético Firebase',{exact:true})).toBeVisible();
    await second.getByRole('button',{name:'Sair da conta Google'}).click();
    await signIn(second,nope);
    await expect(second.getByText('Não foi possível validar a sessão institucional e carregar os registros.')).toBeVisible();
    await expect(second.getByText('Estudante Sintético Firebase',{exact:true})).toHaveCount(0);
  } finally { await secondary.close(); }
});
