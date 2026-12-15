import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';

test('da Ficha 360 ao relatório: revisa registro e baixa PDF individual',async({page})=>{
  await page.goto('/?apresentacao=1');
  await page.getByRole('button',{name:'2. Ficha 360°'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Relatório PDF'}).click();
  const preview=page.getByRole('article',{name:'Prévia do relatório individual'});
  await expect(preview.getByRole('heading',{name:'Lia Horizonte'})).toBeVisible();
  await expect(preview.getByText(/Falta definir o que vai entregar/)).toHaveCount(0);
  await page.getByText(/Revisar registros para a família/).click();
  await page.getByRole('checkbox',{name:/Falta definir o que vai entregar/}).check();
  await expect(preview.getByText(/Falta definir o que vai entregar/)).toBeVisible();
  await expect(preview.getByText(/Nota reservada fictícia/)).toHaveCount(0);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Baixar PDF individual'}).click();
  const file=await pending;
  expect(file.suggestedFilename()).toMatch(/^mentoria360-familia-lia-horizonte-.*\.pdf$/);
  const pdf=await PDFDocument.load(await readFile((await file.path())!));
  expect(pdf.getPageCount()).toBeGreaterThan(0);
});

test('coordenação baixa turma inteira e pode escolher nomes de turmas diferentes',async({page})=>{
  await page.goto('/?apresentacao=1');
  await page.getByRole('button',{name:'3. Radar'}).click();
  await page.getByLabel('Destino do relatório').selectOption('staff');
  await page.getByText('Exportar uma turma ou escolher estudantes',{exact:true}).click();
  await page.getByLabel('Turma para exportação').selectOption('2MIN1');
  let pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Baixar pasta (ZIP)'}).click();
  let file=await pending;
  expect(file.suggestedFilename()).toMatch(/^mentoria360-interno-.*\.zip$/);
  let pdfs=unzipSync(await readFile((await file.path())!));
  expect(Object.keys(pdfs)).toEqual(['Mentoria360/2min1/001-nina-vale.pdf','Mentoria360/2min1/002-theo-ipe.pdf']);
  await page.getByLabel('Quem entra no lote').selectOption('selected');
  await page.getByLabel('Buscar estudante para o lote').fill('Lia');
  await page.getByRole('checkbox',{name:'Lia Horizonte · 1MIN1'}).check();
  await page.getByLabel('Buscar estudante para o lote').fill('Theo');
  await page.getByRole('checkbox',{name:'Theo Ipê · 2MIN1'}).check();
  pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Baixar pasta (ZIP)'}).click();
  file=await pending;
  pdfs=unzipSync(await readFile((await file.path())!));
  expect(Object.keys(pdfs)).toEqual(['Mentoria360/1min1/001-lia-horizonte.pdf','Mentoria360/2min1/002-theo-ipe.pdf']);
  await page.getByLabel(/Simulação de perfil/).selectOption('professor');
  await expect(page.getByText('Exportar uma turma ou escolher estudantes',{exact:true})).toHaveCount(0);
  expect(await page.getByLabel('Destino do relatório').locator('option').allTextContents()).toEqual(['Família · pauta revisada']);
});

test('celular: prévia institucional, data, assinatura e PDF sem rolagem horizontal', async ({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/?apresentacao=1');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href','/brand/positivo-internacional.jpg');
  await page.getByRole('button',{name:'2. Ficha 360°'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Relatório PDF'}).click();
  const preview=page.getByRole('article',{name:'Prévia do relatório individual'});
  await expect(preview.getByRole('img',{name:'Colégio Positivo Internacional'})).toBeVisible();
  await page.getByText(/Revisar registros para a família/).click();
  await page.getByRole('checkbox',{name:/Falta definir o que vai entregar/}).check();
  await expect(preview.getByText(/Data do relato:/).first()).toBeVisible();
  await expect(preview.getByRole('heading',{name:'Assinaturas e ciência'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Baixar PDF individual'}).click();
  const file=await pending;
  expect((await PDFDocument.load(await readFile((await file.path())!))).getPageCount()).toBeGreaterThan(0);
});
