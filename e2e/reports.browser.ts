import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { nav, noHorizontalScroll, presentationStep } from './helpers';

test('da ficha ao relatório: revisa registro e baixa PDF individual', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await presentationStep(page, '2. Ficha do estudante').click();
  await page.getByRole('button', { name: 'Relatório PDF' }).click();
  await expect(page.locator('#report-student-select')).toHaveValue('demo-student-1');
  const preview = page.getByRole('article', { name: 'Prévia do relatório individual' });
  await expect(preview.getByRole('heading', { name: 'Lia Horizonte' })).toBeVisible();
  await expect(preview.getByText(/Falta definir o que vai entregar/)).toHaveCount(0);
  await page.getByText(/Revisar registros para a família/).click();
  await page.getByRole('checkbox', { name: /Falta definir o que vai entregar/ }).check();
  await expect(preview.getByText(/Falta definir o que vai entregar/)).toBeVisible();
  await expect(preview.getByText(/Nota reservada fictícia/)).toHaveCount(0);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF individual' }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/^mentoria360-familia-lia-horizonte-.*\.pdf$/);
  const pdf = await PDFDocument.load(await readFile((await file.path())!));
  expect(pdf.getPageCount()).toBeGreaterThan(0);
});

test('relatório individual: busca filtra a lista de estudantes', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await nav(page, 'Relatórios').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Relatórios e documentos' })).toBeVisible();
  await expect(page.getByText('Escolha um estudante', { exact: true }).last()).toBeVisible();
  await page.getByLabel('Buscar estudante').fill('ravi');
  await expect(page.locator('#report-student-select option')).toHaveCount(2);
  await page.getByLabel('Estudante do relatório').selectOption('demo-student-4');
  await expect(page.getByRole('article', { name: 'Prévia do relatório individual' }).getByRole('heading', { name: 'Ravi Luar' })).toBeVisible();
  await page.getByLabel('Buscar estudante').fill('ninguém');
  await expect(page.getByText('Nenhum estudante corresponde à busca.')).toBeVisible();
});

test('coordenação baixa turma inteira e pode escolher nomes de turmas diferentes', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await nav(page, 'Relatórios').click();
  await page.getByRole('tab', { name: 'PDFs por turma (ZIP)' }).click();
  await page.getByLabel('Destino do relatório').selectOption('staff');
  await page.getByLabel('Turma para exportação').selectOption('2MIN1');
  let pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar pasta (ZIP)' }).click();
  let file = await pending;
  expect(file.suggestedFilename()).toMatch(/^mentoria360-interno-.*\.zip$/);
  let pdfs = unzipSync(await readFile((await file.path())!));
  expect(Object.keys(pdfs)).toEqual(['Mentoria360/2min1/001-nina-vale.pdf', 'Mentoria360/2min1/002-theo-ipe.pdf']);
  await page.getByLabel('Quem entra no lote').selectOption('selected');
  await page.getByLabel('Buscar estudante para o lote').fill('Lia');
  await page.getByRole('checkbox', { name: 'Lia Horizonte · 1MIN1' }).check();
  await page.getByLabel('Buscar estudante para o lote').fill('Theo');
  await page.getByRole('checkbox', { name: 'Theo Ipê · 2MIN1' }).check();
  pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar pasta (ZIP)' }).click();
  file = await pending;
  pdfs = unzipSync(await readFile((await file.path())!));
  expect(Object.keys(pdfs)).toEqual(['Mentoria360/1min1/001-lia-horizonte.pdf', 'Mentoria360/2min1/002-theo-ipe.pdf']);

  // Professor: sem lote por turma e só com o destino família.
  await page.locator('#role-switcher').selectOption('professor');
  await nav(page, 'Relatórios').click();
  await expect(page.getByRole('tab', { name: 'PDFs por turma (ZIP)' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Orientações alimentares' })).toHaveCount(0);
  await page.getByLabel('Estudante do relatório').selectOption('demo-student-1');
  expect(await page.getByLabel('Destino do relatório').locator('option').allTextContents()).toEqual(['Família · pauta revisada']);
});

test('orientações alimentares: lista imprimível registrada na auditoria', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Relatórios').click();
  await page.getByRole('tab', { name: 'Orientações alimentares' }).click();
  const list = page.getByTestId('printable-report-preview');
  await expect(list.getByRole('heading', { name: /^Orientações alimentares — \d+ estudantes?$/ })).toBeVisible();
  await page.evaluate(() => { window.print = () => undefined; });
  await list.getByRole('button', { name: 'Imprimir lista' }).click();
  await expect(list.getByRole('status')).toHaveText('Lista preparada e registrada na auditoria.');
  await nav(page, 'Administração').click();
  await page.getByRole('tab', { name: /^Perfis e auditoria/ }).click();
  await expect(page.getByTestId('audit-log-tbody')).toContainText('EXPORTACAO_RELATORIO');
});

test('celular: prévia institucional, data, assinatura e PDF sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?apresentacao=1');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/brand/positivo-internacional.jpg');
  await presentationStep(page, '2. Ficha do estudante').click();
  await page.getByRole('button', { name: 'Relatório PDF' }).click();
  const preview = page.getByRole('article', { name: 'Prévia do relatório individual' });
  await expect(preview.getByRole('img', { name: 'Colégio Positivo Internacional' })).toBeVisible();
  await page.getByText(/Revisar registros para a família/).click();
  await page.getByRole('checkbox', { name: /Falta definir o que vai entregar/ }).check();
  await expect(preview.getByText(/Data do relato:/).first()).toBeVisible();
  await expect(preview.getByRole('heading', { name: 'Assinaturas e ciência' })).toBeVisible();
  await noHorizontalScroll(page, 360);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF individual' }).click();
  const file = await pending;
  expect((await PDFDocument.load(await readFile((await file.path())!))).getPageCount()).toBeGreaterThan(0);
});
