import { test, expect } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';

test('cofre: arquivo sintético, bloqueio no reload e recuperação com a senha', async ({page}) => {
  const password='senha-longa-apenas-para-teste';
  await page.goto('/');
  await page.getByText('Opções do cofre local',{exact:true}).click();
  await page.getByLabel('Base real (JSON)').setInputFiles({
    name:'sintetico.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({format:'mentoria360-local-v2',dataset:syntheticPrivateBase()})),
  });
  await page.getByLabel('Senha do cofre').fill(password);
  await page.getByLabel('Confirmar senha').fill(password);
  await page.getByRole('button',{name:'Importar e salvar base real'}).click();
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await page.getByRole('button',{name:'Ver todos os estudantes'}).click();
  await expect(page.getByText('Pessoa Fictícia',{exact:true}).first()).toBeVisible();
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await page.reload();
  await page.getByText("Desbloquear cofre local",{exact:true}).click();
  await expect(page.getByText('Pessoa Fictícia',{exact:true})).toHaveCount(0);
  await page.getByLabel('Senha do cofre').fill('senha-errada');
  await page.getByRole('button',{name:'Desbloquear base real'}).click();
  await expect(page.getByText('Senha incorreta ou arquivo local corrompido.')).toBeVisible();
  await page.getByLabel('Senha do cofre').fill(password);
  await page.getByRole('button',{name:'Desbloquear base real'}).click();
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await page.getByRole('button',{name:'Ver todos os estudantes'}).click();
  await expect(page.getByText('Pessoa Fictícia',{exact:true}).first()).toBeVisible();
});

test('menu móvel abre e navega com a marca institucional', async ({page}) => {
  await page.setViewportSize({width:820,height:1180});
  await page.goto('/');
  await page.getByRole('button',{name:/abrir menu/i}).click();
  const menu=page.getByRole('dialog',{name:'Menu de navegação'});
  await expect(menu.getByRole('img',{name:'Colégio Positivo Internacional'})).toHaveJSProperty('complete',true);
  await menu.getByRole('button',{name:/Gestão V2/}).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading',{name:/Gestão pedagógica/})).toBeVisible();
});

test('cofre vincula transcrição fictícia e a mantém fora da pauta familiar',async({page})=>{
  const dataset=syntheticPrivateBase();
  dataset.sourceInfo!.sourcePolicy='separated-v1';
  dataset.legacyLinks=[{id:'doc-demo',studentId:'synthetic',classCode:'SEM_TURMA',category:'Conversa com Mentor',title:'Documento fictício',googleDocUrl:'https://docs.google.com/document/d/demo_doc/edit',migratedAt:''}];
  dataset.documentSnapshots=[{linkId:'doc-demo',studentId:'synthetic',documentId:'demo_doc',checkedAt:'2026-12-15',status:'read',identity:'title_match',title:'Pessoa Fictícia',text:'Relato bruto de teste.',dateMentions:['03/12/2026'],hasContent:true}];
  await page.goto('/');
  await page.getByText('Opções do cofre local',{exact:true}).click();
  await page.getByLabel('Base real (JSON)').setInputFiles({name:'sintetico.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'mentoria360-local-v2',dataset}))});
  await page.getByLabel('Senha do cofre').fill('senha-longa-apenas-para-teste');
  await page.getByLabel('Confirmar senha').fill('senha-longa-apenas-para-teste');
  await page.getByRole('button',{name:'Importar e salvar base real'}).click();
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await page.getByRole('button',{name:'Ver todos os estudantes'}).click();
  await page.getByText('Pessoa Fictícia',{exact:true}).first().click();
  const drawer=page.getByRole('dialog');
  await drawer.getByRole('tab',{name:'Documentos (1)'}).click();
  await drawer.getByText('Ler documento — texto de origem').click();
  await expect(drawer.getByText('Relato bruto de teste.')).toBeVisible();
  await expect(drawer.getByText(/Datas citadas: 03\/12\/2026/)).toBeVisible();
  await drawer.getByRole('button',{name:'Relatório PDF'}).click();
  const preview=page.getByRole('article',{name:'Prévia do relatório individual'});
  await expect(preview.getByText('Relato bruto de teste.')).toHaveCount(0);
  await page.getByLabel('Destino do relatório').selectOption('source');
  await expect(preview.getByText(/Relato bruto de teste/)).toBeVisible();
});
