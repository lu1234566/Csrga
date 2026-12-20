import { test, expect } from '@playwright/test';
import { nav } from './helpers';

test('turma: seleção, busca, filtros, ordenação e meta de conversa', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await nav(page, 'Turmas').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Todas as turmas' })).toBeVisible();
  const count = page.getByRole('tabpanel').getByRole('status');
  await expect(count).toHaveText('4 de 4 estudantes');

  await page.locator('#class-select').selectOption('1MIN1');
  await expect(page.getByRole('heading', { level: 1, name: 'Turma 1MIN1' })).toBeVisible();
  await expect(count).toHaveText('2 de 2 estudantes');
  const table = page.getByRole('table', { name: 'Acompanhamento dos estudantes' });
  await expect(table.getByRole('row', { name: /Lia Horizonte/ })).toContainText('Há 6 dias');
  await expect(table.getByRole('row', { name: /Ravi Luar/ })).toContainText('Sem registro');

  const filters = page.getByRole('group', { name: 'Filtrar estudantes' });
  await filters.getByRole('button', { name: /^Prazo vencido/ }).click();
  await expect(count).toHaveText('1 de 2 estudantes');
  await expect(table.getByRole('row', { name: /Lia Horizonte/ })).toBeVisible();
  await filters.getByRole('button', { name: /^Sem conversa recente/ }).click();
  await expect(count).toHaveText('1 de 2 estudantes');
  await expect(table.getByRole('row', { name: /Ravi Luar/ })).toBeVisible();

  await page.getByLabel('Meta de conversa').selectOption('30');
  await expect(page.getByText(/com conversa nos últimos 30 dias/)).toBeVisible();
  await filters.getByRole('button', { name: /^Todos/ }).click();

  await page.getByLabel('Ordenar por').selectOption('contact');
  await expect(table.locator('tbody tr').first()).toContainText('Ravi Luar');
  await page.getByLabel('Ordenar por').selectOption('name');
  await expect(table.locator('tbody tr').first()).toContainText('Lia Horizonte');

  await page.getByLabel('Buscar na turma').fill('artes');
  await expect(count).toHaveText('1 de 2 estudantes');
  await page.getByLabel('Buscar na turma').fill('sem resultado algum');
  await expect(page.getByText('Nenhum estudante com estes filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(count).toHaveText('2 de 2 estudantes');

  // Registrar a partir da linha atualiza o último contato.
  await page.getByRole('button', { name: 'Registrar atendimento para Ravi Luar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo registro' });
  await expect(dialog.getByRole('searchbox', { name: 'Estudante', exact: true })).toHaveCount(0);
  await dialog.getByLabel('O que foi conversado').fill('Primeira conversa de mentoria do ano.');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(table.getByRole('row', { name: /Ravi Luar/ })).toContainText('Hoje');

  // Abrir pela linha leva à ficha com o botão de voltar para a turma.
  await table.getByRole('button', { name: 'Lia Horizonte', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lia Horizonte' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar à turma' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Turma 1MIN1' })).toBeVisible();
});

test('turma: quadro de projetos IB muda a etapa e mantém as contagens', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await nav(page, 'Turmas').click();
  await page.getByRole('tab', { name: 'Projetos IB' }).click();
  await expect(page.getByTestId('kanban-count-atencao')).toHaveText('1');
  await expect(page.getByTestId('kanban-count-em_andamento')).toHaveText('1');
  await page.getByLabel('Etapa do projeto de Lia Horizonte').selectOption('em_andamento');
  await expect(page.getByTestId('kanban-count-atencao')).toHaveText('0');
  await expect(page.getByTestId('kanban-count-em_andamento')).toHaveText('2');
  await page.getByLabel('Buscar projeto').fill('germinação');
  await expect(page.getByTestId('kanban-count-em_andamento')).toHaveText('1');
  await page.getByLabel('Buscar projeto').clear();
  await page.getByRole('group', { name: 'Tipo de projeto' }).getByRole('button', { name: 'Personal Project' }).click();
  await expect(page.getByTestId('kanban-count-em_andamento')).toHaveText('1');
  await expect(page.getByTestId('kanban-col-em_andamento')).toContainText('Lia Horizonte');
});

test('turma: professor não cadastra nem administra; eventos vê só restrições alimentares', async ({ page }) => {
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('professor');
  await nav(page, 'Turmas').click();
  await expect(page.getByRole('table', { name: 'Acompanhamento dos estudantes' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cadastrar estudante' })).toHaveCount(0);
  await expect(nav(page, 'Administração')).toHaveCount(0);
  await page.locator('#role-switcher').selectOption('apoio_eventos');
  await expect(nav(page, 'Turmas')).toHaveCount(0);
  await expect(nav(page, 'Restrições alimentares')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Restrições alimentares e alergias' })).toBeVisible();
  await page.getByLabel('Buscar restrição alimentar ou estudante').fill('termo que não existe');
  await page.locator('#role-switcher').selectOption('coordenacao');
  await expect(nav(page, 'Administração')).toBeVisible();
});
