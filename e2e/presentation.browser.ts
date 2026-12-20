import { expect, test } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { presentationStep, topbar } from './helpers';

test('modo apresentação: roteiro em quatro etapas, convocação, pauta e reinício', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  const guide = page.getByRole('navigation', { name: 'Etapas do roteiro' });
  await expect(guide).toBeVisible();
  await expect(topbar(page)).toContainText('Apresentação · dados fictícios');
  await expect(topbar(page).getByRole('button', { name: /base real/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0);
  await expect(page.getByText(/^Prazo vencido ·/)).toBeVisible();
  await expect(page.getByText('Revisar o plano do Projeto Pessoal com a estudante.').first()).toBeVisible();

  await presentationStep(page, '2. Ficha do estudante').click();
  await expect(presentationStep(page, '2. Ficha do estudante')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByRole('heading', { level: 1, name: 'Lia Horizonte' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao início' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();

  await presentationStep(page, '3. Turma').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Todas as turmas' })).toBeVisible();

  await presentationStep(page, '4. Conselho').click();
  await expect(page.getByLabel('Turma do conselho')).toHaveValue('2MIN1');
  await page.getByLabel('Disciplina').fill('Matemática');
  await page.getByRole('button', { name: 'Convocar para apoio' }).click();
  await expect(page.getByText('Todos os estudantes com sinalização de conselho já possuem apoio registrado.')).toBeVisible();
  await expect(page.getByTestId('printable-report-preview')).toContainText('Dados fictícios');
  await expect(page.getByTestId('printable-report-preview')).toContainText('Theo Ipê');
  await page.emulateMedia({ media: 'print' });
  await expect(guide).toBeHidden();
  await expect(page.getByTestId('printable-report-preview')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reiniciar demonstração' }).click();
  await expect(presentationStep(page, '1. Início')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText(/^Prazo vencido ·/)).toBeVisible();
  await presentationStep(page, '4. Conselho').click();
  await expect(page.getByRole('button', { name: 'Convocar para apoio' })).toBeVisible();
});

test('arquivo de apresentação funciona offline, sem pedidos externos', async ({ page, context }) => {
  const artifact = process.env.PRESENTATION_ARTIFACT;
  test.skip(!artifact, 'Defina PRESENTATION_ARTIFACT para testar a versão HTML portátil.');
  await context.setOffline(true);
  const remote: string[] = [];
  page.on('request', request => { if (/^https?:/i.test(request.url())) remote.push(request.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pathToFileURL(artifact!).href);
  await expect(page.getByRole('navigation', { name: 'Etapas do roteiro' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  await expect(page.getByRole('img', { name: 'Colégio Positivo Internacional' }).last()).toBeVisible();
  expect(await page.getByRole('img', { name: 'Colégio Positivo Internacional' }).last().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Fechar menu lateral' }).click();
  await page.getByRole('button', { name: '4. Conselho' }).click();
  await expect(page.getByTestId('printable-report-preview')).toContainText('Dados fictícios');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(remote).toEqual([]);
});
