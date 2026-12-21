import { test, expect, type Browser, type Page } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import type { HubDataset, Student } from '../src/types/pedagogical';
import { label, nav, topbar } from './helpers';

// Teste real da base compartilhada nos emuladores do Firebase: contas Google fictícias de um domínio
// de teste, regras do firestore.rules e dados fictícios. Nada aqui toca o projeto real da escola.
const PROJECT = 'demo-mentoria360';
const FS = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner' };
const DOMAIN = 'escola-teste.example';
const ANA = `ana@${DOMAIN}`, BIA = `bia@${DOMAIN}`, CAIO = `caio@${DOMAIN}`, FORA = 'pessoa@outro-dominio.example';

function fictitiousBase(): HubDataset {
  const d = syntheticPrivateBase();
  const student = (id: string, fullName: string, classCode: Student['classCode'], programStage: Student['programStage']): Student =>
    ({ ...d.students[0], id, fullName, classCode, programStage, institutionalEmail: `${id}@alunos.${DOMAIN}` });
  d.students = [student('aluno-1', 'Aluna Fictícia Um', '2MIN1', 'DP'), student('aluno-2', 'Aluno Fictício Dois', '2MIN1', 'DP'),
    student('aluno-3', 'Aluna Fictícia Três', '1MIN1', 'MYP'), student('aluno-4', 'Aluno Fictício Quatro', '3MIN1', 'DP')];
  const klass = (code: Student['classCode'], programStage: Student['programStage'], studentCount: number) => ({ id: code, code, label: code, programStage, leadMentor: '', studentCount, legacyDocsCount: 0 });
  d.classes = [klass('1MIN1', 'MYP', 1), klass('2MIN1', 'DP', 2), klass('3MIN1', 'DP', 1)];
  d.sourceInfo = { ...d.sourceInfo!, namedRows: 4 };
  d.legacyLinks = [{ id: 'doc-1', studentId: 'aluno-1', classCode: '2MIN1', category: 'Conversa com Mentor', title: 'Conversa fictícia', googleDocUrl: 'https://docs.google.com/document/d/FICTICIO123/edit', migratedAt: '2026-12-19' }];
  d.documentSnapshots = [{ linkId: 'doc-1', studentId: 'aluno-1', documentId: 'FICTICIO123', checkedAt: '2026-12-19', status: 'read', identity: 'title_match', title: 'Conversa fictícia', text: 'Texto fictício do documento.', dateMentions: ['2026-03-01'], hasContent: true }];
  d.sourceRows = [{studentId:'aluno-1',sheet:'Planilha fictícia',row:2,fields:[{cell:'B2',label:'E E',value:'Tema fictício do projeto',link:''}]}];
  return d;
}

async function resetEmulators() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  // Primeira pessoa da coordenação: cadastrada direto no banco, como no console do Firebase.
  const res = await fetch(`${FS}/staff/${ANA}`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { email: { stringValue: ANA }, name: { stringValue: 'Ana' }, active: { booleanValue: true } } }) });
  expect(res.ok).toBe(true);
}
/** Lê o banco direto no emulador (sem regras), para conferir o que foi gravado de fato. */
async function serverDocs(collection: string): Promise<Record<string, unknown>[]> {
  const json = await (await fetch(`${FS}/${collection}?pageSize=300`, { headers: OWNER })).json() as { documents?: { fields: Record<string, Record<string, unknown>> }[] };
  const value = (v: Record<string, unknown>): unknown => 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue
    : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'nullValue' in v ? null : v;
  return (json.documents ?? []).map(doc => Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, value(v)])));
}

async function session(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('dialog', dialog => dialog.type() === 'prompt' ? dialog.accept(email) : dialog.accept());
  await page.goto('/');
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  return page;
}
const opened = (page: Page) => expect(topbar(page).getByText('Base compartilhada · coordenação')).toBeVisible();
const saved = (page: Page) => expect(topbar(page).getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible();
const directory = (page: Page) => page.getByRole('region', { name: 'Estudantes', exact: true });
async function openStudents(page: Page) {
  await nav(page, 'Administração').click();
  await page.getByRole('tab', { name: 'Estudantes' }).click();
}

test.describe.configure({ mode: 'serial' });
let ana: Page;
let bia: Page;

test.beforeAll(resetEmulators);

test('conta fora da lista e conta de outro domínio não entram', async ({ browser }) => {
  for (const email of [CAIO, FORA]) {
    const page = await session(browser, email);
    await expect(page.getByRole('alert')).toContainText('ainda não tem acesso');
    await expect(page.getByText('Conta usada: ' + email)).toBeVisible();
    await page.context().close();
  }
});

test('primeira entrada: base vazia, importação da base fictícia', async ({ browser }) => {
  ana = await session(browser, ANA);
  await expect(ana.getByRole('heading', { name: 'Base compartilhada vazia' })).toBeVisible();
  await ana.getByLabel('Arquivo da base (JSON)').setInputFiles({ name: 'base-ficticia.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'mentoria360-local-v2', dataset: fictitiousBase() })) });
  await ana.getByRole('button', { name: 'Importar para a base compartilhada' }).click();
  await opened(ana);
  await saved(ana);
  expect((await serverDocs('students')).length).toBe(4);
  expect((await serverDocs('meta')).length).toBe(1);
  expect((await serverDocs('packs')).map(p => p.name).sort()).toEqual(['documentSnapshots', 'legacyLinks', 'sourceRows']);
});

test('equipe: Ana se cadastra, libera Bia e o domínio externo é recusado', async () => {
  await nav(ana, 'Administração').click();
  await ana.getByRole('tab', { name: /^Equipe/ }).click();
  const panel = ana.getByRole('region', { name: 'Equipe que usa o Mentoria360' });
  const form = panel.getByRole('form', { name: 'Adicionar pessoa à equipe' });
  await expect(form.getByLabel('E-mail Google da escola')).toHaveValue(ANA);
  await form.getByLabel(label('Nome como aparece para a equipe')).fill('Coord. Ana Teste');
  await form.getByLabel(label('Função')).selectOption('Coordenação geral');
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(panel.getByRole('status')).toContainText('Coord. Ana Teste entrou na equipe.');

  await form.getByLabel(label('Nome como aparece para a equipe')).fill('Pessoa De Fora');
  await form.getByLabel(label('Função')).selectOption('Mentoria');
  await form.getByLabel('E-mail Google da escola').fill(FORA);
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(form.getByText(`Use um e-mail @${DOMAIN}, o mesmo domínio da sua conta.`)).toBeVisible();
  // O formulário leva o cursor ao campo com erro; espera isso antes de seguir digitando, como uma pessoa faria.
  await expect(form.getByLabel('E-mail Google da escola')).toBeFocused();

  await form.getByLabel(label('Nome como aparece para a equipe')).fill('Profa. Bia Teste');
  await form.getByLabel('E-mail Google da escola').fill(BIA);
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(panel.getByRole('list', { name: 'Pessoas da equipe' }).getByRole('listitem').filter({ hasText: 'Profa. Bia Teste' })).toContainText(BIA);
  await saved(ana);
  await expect.poll(async () => (await serverDocs('staff')).find(s => s.email === BIA)?.active).toBe(true);
  // "Salvo" pode aparecer antes de a gravação da equipe começar: espera o banco.
  await expect.poll(async () => (await serverDocs('team_members')).map(m => `${m.name} <${m.email}>`).sort())
    .toEqual([`Coord. Ana Teste <${ANA}>`, `Profa. Bia Teste <${BIA}>`]);
  expect((await serverDocs('staff')).some(s => s.email === FORA)).toBe(false);
});

test('Bia entra na mesma base e as alterações aparecem na hora para a outra pessoa', async ({ browser }) => {
  bia = await session(browser, BIA);
  await opened(bia);
  await expect(bia.getByRole('heading', { name: 'Base compartilhada vazia' })).toHaveCount(0);
  await openStudents(ana);
  await openStudents(bia);
  await expect(directory(bia).getByRole('row', { name: /Aluna Fictícia Um/ })).toBeVisible();

  // Ana corrige um cadastro; a lista aberta na tela de Bia muda sozinha.
  await directory(ana).getByRole('button', { name: 'Editar cadastro de Aluna Fictícia Um' }).click();
  const edit = ana.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('form', { name: 'Editar cadastro' });
  await edit.getByLabel('Nome completo').fill('Aluna Fictícia Um Corrigida');
  await edit.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(directory(bia).getByRole('row', { name: /Aluna Fictícia Um Corrigida/ })).toBeVisible();

  // Bia cadastra uma estudante nova; aparece para Ana.
  await directory(bia).getByRole('button', { name: 'Cadastrar estudante' }).click();
  const dialog = bia.getByRole('dialog', { name: 'Cadastrar estudante' });
  const form = dialog.getByRole('form', { name: 'Novo estudante' });
  await form.getByLabel('Nome completo').fill('Estudante Nova Fictícia');
  await form.getByLabel('Turma').selectOption('1MIN1');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(dialog.getByRole('status')).toContainText('Estudante Nova Fictícia cadastrado(a).');
  await dialog.getByRole('button', { name: 'Fechar cadastrar estudante' }).click();
  await expect(directory(ana).getByRole('row', { name: /Estudante Nova Fictícia/ })).toBeVisible();

  // Bia registra uma conversa na ficha; Ana vê na linha do tempo.
  await directory(bia).getByRole('button', { name: 'Abrir ficha de Aluno Fictício Dois' }).click();
  await bia.getByRole('button', { name: 'Registrar', exact: true }).click();
  const record = bia.getByRole('region', { name: 'Novo registro na linha do tempo' });
  await record.getByLabel('O que foi conversado').fill('Conversa fictícia registrada pela Bia.');
  await record.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(bia.getByTestId('student-timeline-list')).toContainText('Conversa fictícia registrada pela Bia.');
  await directory(ana).getByRole('button', { name: 'Abrir ficha de Aluno Fictício Dois' }).click();
  await expect(ana.getByRole('tab', { name: 'Linha do tempo (1)' })).toBeVisible();
  await ana.getByRole('tab', { name: /^Linha do tempo/ }).click();
  await expect(ana.getByTestId('student-timeline-list')).toContainText('Conversa fictícia registrada pela Bia.');
  await saved(ana); await saved(bia);
  const records = await serverDocs('timeline_records');
  expect(records.map(r => r.summary)).toContain('Conversa fictícia registrada pela Bia.');
});

test('duas pessoas editando ao mesmo tempo estudantes diferentes: as duas mudanças ficam', async () => {
  await openStudents(ana); await openStudents(bia);
  const rename = async (page: Page, from: string, to: string) => {
    await directory(page).getByRole('button', { name: 'Editar cadastro de ' + from }).click();
    const form = page.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('form', { name: 'Editar cadastro' });
    await form.getByLabel('Nome completo').fill(to);
    return form.getByRole('button', { name: 'Salvar alterações' });
  };
  const [a, b] = [await rename(ana, 'Aluna Fictícia Três', 'Aluna Três (Ana)'), await rename(bia, 'Aluno Fictício Quatro', 'Aluno Quatro (Bia)')];
  await Promise.all([a.click(), b.click()]);
  for (const page of [ana, bia]) {
    await expect(directory(page).getByRole('row', { name: /Aluna Três \(Ana\)/ })).toBeVisible();
    await expect(directory(page).getByRole('row', { name: /Aluno Quatro \(Bia\)/ })).toBeVisible();
  }
  await saved(ana); await saved(bia);
  const names = (await serverDocs('students')).map(s => s.fullName).sort();
  expect(names).toEqual(['Aluna Fictícia Um Corrigida', 'Aluna Três (Ana)', 'Aluno Fictício Dois', 'Aluno Quatro (Bia)', 'Estudante Nova Fictícia']);
});

test('mesmo estudante, campos diferentes, ao mesmo tempo: nenhuma mudança se perde', async () => {
  const open = async (page: Page) => {
    await directory(page).getByRole('button', { name: 'Editar cadastro de Aluna Fictícia Um Corrigida' }).click();
    return page.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('form', { name: 'Editar cadastro' });
  };
  const [formA, formB] = [await open(ana), await open(bia)];
  await formA.getByLabel('Nome completo').fill('Aluna Um (nome pela Ana)');
  await formB.getByLabel('Turma').selectOption('1MIN1');
  await Promise.all([formA.getByRole('button', { name: 'Salvar alterações' }).click(), formB.getByRole('button', { name: 'Salvar alterações' }).click()]);
  for (const page of [ana, bia]) await expect(directory(page).getByRole('row', { name: /Aluna Um \(nome pela Ana\)/ })).toContainText('1MIN1');
  await saved(ana); await saved(bia);
  const doc = (await serverDocs('students')).find(st => st.id === 'aluno-1')!;
  expect([doc.fullName, doc.classCode]).toEqual(['Aluna Um (nome pela Ana)', '1MIN1']);
});

test('formulário aberto enquanto outra pessoa salva: ao gravar, só o campo mudado vai, e a turma nova fica', async () => {
  const form = (page: Page) => page.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('form', { name: 'Editar cadastro' });
  await directory(ana).getByRole('button', { name: 'Editar cadastro de Aluno Quatro (Bia)' }).click();
  await expect(form(ana).getByLabel('Turma')).toHaveValue('3MIN1');
  // Bia muda a turma e salva enquanto o formulário da Ana continua aberto.
  await directory(bia).getByRole('button', { name: 'Editar cadastro de Aluno Quatro (Bia)' }).click();
  await form(bia).getByLabel('Turma').selectOption('2MIN1');
  await form(bia).getByRole('button', { name: 'Salvar alterações' }).click();
  await saved(bia);
  await expect(form(ana).getByTestId('edit-updated-meanwhile')).toBeVisible();
  await expect(form(ana).getByLabel('Turma')).toHaveValue('2MIN1');
  await form(ana).getByLabel('Nome completo').fill('Aluno Quatro (Bia e Ana)');
  await form(ana).getByRole('button', { name: 'Salvar alterações' }).click();
  await saved(ana);
  for (const page of [ana, bia]) await expect(directory(page).getByRole('row', { name: /Aluno Quatro \(Bia e Ana\)/ })).toContainText('2MIN1');
  const doc = (await serverDocs('students')).find(st => st.id === 'aluno-4')!;
  expect([doc.fullName, doc.classCode, doc.programStage]).toEqual(['Aluno Quatro (Bia e Ana)', '2MIN1', 'DP']);
});

test('sem internet: a alteração espera e é enviada quando a conexão volta', async () => {
  await ana.context().setOffline(true);
  await directory(ana).getByRole('button', { name: 'Editar cadastro de Aluno Fictício Dois' }).click();
  const form = ana.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('form', { name: 'Editar cadastro' });
  await form.getByLabel('Nome completo').fill('Aluno Dois (editado sem internet)');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(topbar(ana).getByRole('status').filter({ hasText: 'Sem conexão: aguardando' })).toBeVisible();
  expect((await serverDocs('students')).find(st => st.id === 'aluno-2')!.fullName).toBe('Aluno Fictício Dois');
  await ana.context().setOffline(false);
  await expect(topbar(ana).getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible({ timeout: 60_000 });
  await expect(directory(bia).getByRole('row', { name: /Aluno Dois \(editado sem internet\)/ })).toBeVisible();
});

test('exclusão de cadastro feito por engano some para todos', async () => {
  await directory(ana).getByRole('button', { name: 'Editar cadastro de Estudante Nova Fictícia' }).click();
  await ana.getByRole('dialog', { name: 'Editar cadastro' }).getByRole('button', { name: 'Excluir cadastro' }).click();
  await expect(directory(bia).getByRole('row', { name: /Estudante Nova Fictícia/ })).toHaveCount(0);
  await saved(ana);
  expect((await serverDocs('students')).some(st => st.fullName === 'Estudante Nova Fictícia')).toBe(false);
});

test('registros detalhados também são compartilhados', async () => {
  const records = (page: Page) => page.getByRole('region', { name: 'Registros detalhados' });
  for (const page of [bia, ana]) {
    await nav(page, 'Turmas').click();
    await page.getByRole('tab', { name: 'Registros detalhados' }).click();
    await records(page).getByRole('navigation', { name: 'Tipos de registro' }).getByRole('button', { name: /^Matrículas e histórico/ }).click();
  }
  await records(bia).getByRole('button', { name: '+ Novo registro' }).click();
  const form = records(bia).locator('form').filter({ has: bia.getByRole('button', { name: 'Salvar', exact: true }) });
  await form.getByRole('combobox', { name: 'Estudante', exact: true }).selectOption({ index: 1 });
  await form.getByLabel(label('Título')).fill('Matrícula fictícia registrada pela Bia');
  await form.getByRole('combobox', { name: 'Turma', exact: true }).selectOption('2MIN1');
  await form.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(records(ana).getByText('Matrícula fictícia registrada pela Bia', { exact: true })).toBeVisible();
  await saved(bia);
  expect((await serverDocs('workspace_entries')).map(e => e.title)).toContain('Matrícula fictícia registrada pela Bia');
});

test('recarregar a página mantém tudo, inclusive equipe, documentos e auditoria', async () => {
  await ana.reload();
  await opened(ana);
  await openStudents(ana);
  await expect(directory(ana).getByRole('row')).toHaveCount(5);
  await directory(ana).getByRole('button', { name: 'Abrir ficha de Aluna Um (nome pela Ana)' }).click();
  await ana.getByRole('tab', { name: /^Documentos/ }).click();
  await expect(ana.getByText('Conversa fictícia').first()).toBeVisible();
  await nav(ana, 'Administração').click();
  await ana.getByRole('tab', { name: /^Perfis e auditoria/ }).click();
  await expect(ana.getByText('Cadastro atualizado: nome.').first()).toBeVisible();
  await expect(ana.getByText(/cadastro\(s\) por manual/)).toBeVisible();
  const audit = await serverDocs('audit_logs');
  expect(audit.length).toBeGreaterThanOrEqual(5);
  expect(new Set(audit.map(a => a._by)).size).toBe(2);
  // Nada foi regravado sem necessidade: o texto dos documentos continua com a gravação da importação;
  // o pacote de vínculos mudou só porque o documento acompanhou a aluna na troca de turma.
  const importer = (await serverDocs('meta'))[0]._by;
  const packs = await serverDocs('packs');
  expect(packs.find(p => p.name === 'documentSnapshots')!._by).toBe(importer);
  expect(JSON.stringify(packs.find(p => p.name === 'legacyLinks')!.items)).toContain('1MIN1');
  await nav(ana, 'Turmas').click();
  await ana.getByRole('tab', { name: 'Registros detalhados' }).click();
  await ana.getByRole('region', { name: 'Registros detalhados' }).getByRole('navigation', { name: 'Tipos de registro' }).getByRole('button', { name: /^Matrículas e histórico/ }).click();
  await expect(ana.getByText('Matrícula fictícia registrada pela Bia', { exact: true })).toBeVisible();
});

test('duas pessoas revisam a mesma origem: uma gravação, sem duplicar ou sobrescrever', async () => {
  for(const [page,text] of [[ana,'Resumo revisado pela Ana'],[bia,'Resumo revisado pela Bia']] as const){
    await nav(page,'Administração').click();
    await page.getByRole('tab',{name:'Histórico importado'}).click();
    const panel=page.getByRole('region',{name:'Histórico importado'});
    await panel.getByRole('button',{name:/Revisar Conversa com Mentor de/}).click();
    const editor=panel.getByRole('region',{name:'Conferir origem selecionada'});
    await editor.getByLabel('Confirmo que a origem pertence a este estudante.').check();
    await editor.getByRole('textbox',{name:/Resumo pedagógico revisado/}).fill(text);
    await editor.getByLabel('Sem data confirmada (não conta como atendimento datado).').check();
    await editor.getByLabel(/Conferi o resumo e a visibilidade selecionada/).check();
  }
  await Promise.allSettled([ana,bia].map(page=>page.getByRole('button',{name:'Confirmar e registrar'}).click({timeout:3000})));
  const rows=async()=>(await serverDocs('timeline_records')).filter(r=>String(r.id).startsWith('historical-document:'));
  await expect.poll(async()=>(await rows()).length).toBe(1);
  const winner=(await rows())[0].summary;
  expect(['Resumo revisado pela Ana','Resumo revisado pela Bia']).toContain(winner);
  await expect.poll(async()=>(await serverDocs('audit_logs')).filter(r=>r.action==='ORIGEM_HISTORICA_REVISADA').length).toBe(1);
  for(const page of [ana,bia]){
    await page.reload();await opened(page);
    await nav(page,'Administração').click();await page.getByRole('tab',{name:'Histórico importado'}).click();
    await expect(page.getByRole('region',{name:'Histórico importado'}).getByText('0 documentos pendentes')).toBeVisible();
  }
  expect((await rows())[0].summary).toBe(winner);
  await ana.getByRole('region',{name:'Histórico importado'}).getByRole('button',{name:/Revisar Extended Essay/}).click();
  const editor=ana.getByRole('region',{name:'Conferir origem selecionada'});
  await editor.getByLabel('Confirmo que a origem pertence a este estudante.').check();
  await editor.getByLabel(/Conferi o texto e confirmo que é adequado/).check();
  await editor.getByRole('button',{name:'Confirmar e registrar'}).click();
  await expect.poll(async()=>(await serverDocs('academic_milestones')).filter(r=>String(r.id).startsWith('historical-project:')).length).toBe(1);
  await expect(bia.getByRole('region',{name:'Histórico importado'}).getByText('0 projetos pendentes')).toBeVisible();
});

test('sinal técnico confirma conexão em tempo real sem mudar estudantes',async()=>{
  const before=await serverDocs('students');
  for(const page of [ana,bia]){
    await nav(page,'Administração').click();
    await page.getByRole('tab',{name:'Base compartilhada'}).click();
    await expect(page.getByRole('region',{name:'Teste de sincronização'}).getByRole('button',{name:'Enviar sinal de teste'})).toBeEnabled();
  }
  await ana.getByRole('button',{name:'Enviar sinal de teste'}).click();
  await expect(bia.getByRole('region',{name:'Teste de sincronização'}).getByText(ANA,{exact:true})).toBeVisible();
  await bia.getByRole('button',{name:'Enviar sinal de teste'}).click();
  await expect(ana.getByRole('region',{name:'Teste de sincronização'}).getByText(BIA,{exact:true})).toBeVisible();
  expect(await serverDocs('students')).toEqual(before);
});

test('backup cifrado baixa, verifica senha e dados no celular sem escrever na base',async()=>{
  const before=await serverDocs('students');
  await ana.setViewportSize({width:390,height:844});
  await expect(ana.getByRole('tab',{name:'Base compartilhada'})).toBeVisible();
  const panel=ana.getByRole('region',{name:'Backup e recuperação'});
  const password='senha fictícia longa de backup';
  await panel.getByLabel('Senha exclusiva do backup (mínimo 16 caracteres)').fill(password);
  await panel.getByLabel('Confirmar senha do backup').fill(password);
  const download=ana.waitForEvent('download');
  await panel.getByRole('button',{name:'Baixar backup cifrado'}).click();
  const file=await download;
  expect(file.suggestedFilename()).toMatch(/\.m360backup$/);
  const path=(await file.path())!;
  const {readFile}=await import('node:fs/promises');
  const {decryptBackup,backupCounts}=await import('../src/lib/sharedBackup');
  const encrypted=await readFile(path,'utf8');
  expect(encrypted).not.toContain('Aluna Fictícia');
  const snapshot=await decryptBackup(encrypted,password);
  expect(backupCounts(snapshot).students).toBe(before.length);
  expect(backupCounts(snapshot).staff).toBeGreaterThanOrEqual(2);
  expect(backupCounts(snapshot).audit_logs).toBeGreaterThan(0);
  await panel.getByLabel('Arquivo de backup cifrado').setInputFiles(path);
  await panel.getByLabel('Senha do arquivo').fill('senha errada');
  await panel.getByRole('button',{name:'Verificar integridade'}).click();
  await expect(panel.getByRole('alert')).toContainText('Senha incorreta');
  await panel.getByLabel('Senha do arquivo').fill(password);
  await panel.getByRole('button',{name:'Verificar integridade'}).click();
  await expect(panel.getByRole('status')).toContainText('Backup válido');
  const overflow=await ana.evaluate(()=>({width:document.documentElement.scrollWidth,items:Array.from(document.querySelectorAll('main *')).filter(e=>e.getBoundingClientRect().right>391).map(e=>e.tagName+'.'+e.className).slice(0,12)}));
  expect(overflow.width,JSON.stringify(overflow.items)).toBeLessThanOrEqual(391);
  const {execFileSync}=await import('node:child_process');
  const result=execFileSync('bun',['scripts/rehearse_backup.ts',path,'demo-mentoria360-restore'],{env:{...process.env,FIRESTORE_EMULATOR_HOST:'127.0.0.1:8080',MENTORIA_BACKUP_PASSWORD:password},encoding:'utf8'});
  expect(result).toContain('Ensaio concluído');
  expect(await serverDocs('students')).toEqual(before);
  await ana.setViewportSize({width:1280,height:720});
});

test('Ana não retira o próprio acesso; ao desativar Bia, a sessão dela fecha na hora', async () => {
  await nav(ana, 'Administração').click();
  await ana.getByRole('tab', { name: /^Equipe/ }).click();
  const panel = ana.getByRole('region', { name: 'Equipe que usa o Mentoria360' });
  await panel.getByRole('button', { name: 'Desativar Coord. Ana Teste' }).click();
  await expect(panel.getByRole('status')).toContainText('Você não pode desativar a sua própria conta.');
  await panel.getByRole('button', { name: 'Desativar Profa. Bia Teste' }).click();
  await expect(bia.getByRole('alert')).toContainText('O acesso desta conta foi desativado');
  await expect.poll(async () => (await serverDocs('staff')).find(s => s.email === BIA)?.active).toBe(false);
  await bia.reload();
  await expect(bia.getByRole('alert')).toContainText('O acesso desta conta foi desativado');
  await saved(ana);
});
