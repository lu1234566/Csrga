import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { label, nav } from './helpers';

const records = (page: Page) => page.getByRole('region', { name: 'Registros detalhados' });
const moduleNav = (page: Page, title: string) => records(page).getByRole('navigation', { name: 'Tipos de registro' }).getByRole('button', { name: new RegExp('^' + title) });
const form = (page: Page) => records(page).locator('form').filter({ has: page.getByRole('button', { name: 'Salvar', exact: true }) });
const chooseStudent = async (page: Page) => { await form(page).getByRole('combobox', { name: 'Estudante', exact: true }).selectOption({ index: 1 }); };
const openRecords = async (page: Page) => {
  await nav(page, 'Turmas').click();
  await page.getByRole('tab', { name: 'Registros detalhados' }).click();
  await expect(records(page)).toBeVisible();
};

test('coordenação edita e filtra registros; bloqueia matrícula duplicada; CSV neutraliza fórmulas', async ({ page }) => {
  await page.goto('/');
  await openRecords(page);
  await moduleNav(page, 'Matrículas e histórico').click();
  // A base fictícia já tem a matrícula do ano atual; usa um ano futuro.
  const year = String(Number(await records(page).getByRole('combobox', { name: 'Ano', exact: true }).inputValue()) + 1);
  await records(page).getByRole('combobox', { name: 'Ano', exact: true }).selectOption(year);
  const newEnrollment = async (title: string) => {
    await records(page).getByRole('button', { name: '+ Novo registro' }).click();
    await chooseStudent(page);
    await form(page).getByLabel(label('Título')).fill(title);
    await form(page).getByRole('combobox', { name: 'Turma', exact: true }).selectOption('SEM_TURMA');
    await form(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  };
  await newEnrollment('=2+2');
  await expect(records(page).getByText('=2+2', { exact: true })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), records(page).getByRole('button', { name: /Exportar resumo CSV/ }).click()]);
  const csv = await readFile((await download.path())!, 'utf-8');
  expect(csv).toContain("'=2+2");
  await records(page).getByRole('button', { name: 'Editar', exact: true }).click();
  await form(page).getByLabel(label('Título')).fill('Matrícula de teste revisada');
  await form(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(records(page).getByText('Matrícula de teste revisada', { exact: true })).toBeVisible();
  await records(page).getByLabel(label('Buscar')).fill('resultado impossível');
  await expect(records(page).getByText('Matrícula de teste revisada', { exact: true })).toHaveCount(0);
  await records(page).getByLabel(label('Buscar')).clear();
  await newEnrollment('Duplicada');
  await expect(records(page).getByRole('alert')).toContainText('Já existe matrícula');
  await form(page).getByRole('button', { name: 'Cancelar' }).click();

  // Excluir pede confirmação.
  page.once('dialog', dialog => dialog.accept());
  await records(page).getByRole('button', { name: 'Excluir' }).click();
  await expect(records(page).getByText('Matrícula de teste revisada', { exact: true })).toHaveCount(0);
});

test('mentor registra indicação de apoio sem sessões e não vê módulos restritos', async ({ page }) => {
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('mentor');
  await expect(nav(page, 'Administração')).toHaveCount(0);
  await openRecords(page);
  await expect(moduleNav(page, 'Ocorrências')).toHaveCount(0);
  await moduleNav(page, 'Indicações de apoio').click();
  await records(page).getByRole('button', { name: '+ Novo registro' }).click();
  await chooseStudent(page);
  await form(page).getByLabel(label('Título')).fill('Apoio sintético');
  await form(page).getByLabel(label('Disciplina')).fill('Inglês');
  await form(page).getByLabel(label('Responsável')).fill('Pessoa fictícia');
  await form(page).getByLabel(label('Motivo')).fill('Teste sem sessões');
  await form(page).getByRole('combobox', { name: 'Família comunicada?' }).selectOption('Não informado');
  await form(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(records(page).getByText('Frequência: Sem sessões', { exact: true })).toBeVisible();
});

test('professor não ganha PEI por troca de perfil', async ({ page }) => {
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('professor');
  await openRecords(page);
  await expect(moduleNav(page, 'Planos individualizados')).toHaveCount(0);
  await expect(moduleNav(page, 'College Counseling')).toHaveCount(0);
  await expect(moduleNav(page, 'Conselho de Classe')).toBeVisible();
});

test('College overview: mentor edita SAT, adiciona universidade e vê a diferença no celular', async ({ page }) => {
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('mentor');
  await openRecords(page);
  await moduleNav(page, 'College Counseling').click();
  const overview = page.getByRole('region', { name: 'Overview College Counseling' });
  await expect(overview).toBeVisible();
  const student = overview.locator('article').first();
  await student.getByRole('button', { name: /Editar SAT de/ }).click();
  await student.getByLabel('SAT obtido').fill('1300');
  await student.getByRole('button', { name: 'Salvar SAT' }).click();
  await student.getByRole('button', { name: 'Adicionar universidade' }).click();
  await form(page).getByLabel(label('Título')).fill('Candidatura fictícia');
  await form(page).getByLabel(label('Universidade')).fill('Universidade Exemplo');
  await form(page).getByLabel(label('País')).fill('País fictício');
  await form(page).getByLabel(label('Curso')).fill('Engenharia');
  await form(page).getByLabel(/SAT ideal/).fill('1450');
  await form(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await records(page).getByRole('button', { name: 'Overview', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(student).toContainText('Universidade Exemplo');
  await expect(student).toContainText('Faltam 150 pontos');
  await student.getByRole('button', { name: /Editar SAT de/ }).click();
  await student.getByLabel('SAT obtido').fill('1500');
  await student.getByRole('button', { name: 'Salvar SAT' }).click();
  await expect(student).toContainText('Meta atingida');
  await expect(student.getByRole('button', { name: 'Editar universidade' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
