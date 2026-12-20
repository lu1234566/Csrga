import { test, expect } from '@playwright/test';
import { nav, noHorizontalScroll, topbar } from './helpers';

test('início: indicadores filtram a lista, concluir atualiza contagem e a busca abre a ficha', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  const lateStat = page.getByRole('button', { name: /Prazos vencidos/ });
  await expect(lateStat).toContainText('1');

  const followUps = page.getByRole('region', { name: 'Próximos passos' });
  await expect(followUps.getByRole('status')).toHaveText('3 próximos passos');
  await lateStat.click();
  await expect(followUps.getByRole('group', { name: 'Filtrar por prazo' }).getByRole('button', { name: /^Vencidos/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(followUps.getByRole('status')).toHaveText('1 próximo passo');
  await expect(followUps.getByText(/^Prazo vencido ·/)).toBeVisible();
  await expect(followUps.getByText('Responsável: Prof. Alex Vale')).toBeVisible();

  // Filtros combinados: responsável e busca.
  await followUps.getByRole('group', { name: 'Filtrar por prazo' }).getByRole('button', { name: /^Todos/ }).click();
  await followUps.getByLabel('Responsável').selectOption({ label: 'Sem responsável (1)' });
  await expect(followUps.getByRole('status')).toHaveText('1 próximo passo');
  await expect(followUps.getByRole('button', { name: 'Abrir ficha de Theo Ipê' })).toBeVisible();
  await followUps.getByLabel('Responsável').selectOption({ label: 'Todos' });
  await followUps.getByLabel('Buscar estudante ou turma').fill('2MIN1');
  await expect(followUps.getByRole('status')).toHaveText('2 próximos passos');
  await followUps.getByLabel('Buscar estudante ou turma').fill('nada parecido');
  await expect(followUps.getByText('Nada pendente com estes filtros.')).toBeVisible();
  await followUps.getByLabel('Buscar estudante ou turma').clear();

  // Concluir o item vencido.
  await lateStat.click();
  await followUps.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Próximo passo concluído.' })).toBeVisible();
  await expect(lateStat).toContainText('0');
  await expect(nav(page, 'Início')).not.toContainText('1');

  // Busca rápida abre a ficha e o botão de voltar retorna ao início.
  await page.getByLabel('Encontrar estudante').fill('theo');
  const results = page.getByRole('list', { name: 'Resultados de estudantes' });
  await results.getByRole('button', { name: /Theo Ipê/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Theo Ipê' })).toBeVisible();
  await expect(nav(page, 'Estudante')).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Voltar ao início' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();

  await page.getByLabel('Encontrar estudante').fill('ninguém com este nome');
  await expect(page.getByText('Nenhum estudante encontrado.')).toBeVisible();
});

test('início: cartões levam à turma filtrada e ao conselho', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  const classes = page.getByRole('region', { name: 'Turmas' });
  await classes.getByRole('button', { name: /^2MIN1/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Turma 2MIN1' })).toBeVisible();
  await expect(page.locator('#class-select')).toHaveValue('2MIN1');
  await nav(page, 'Início').click();
  await classes.getByRole('button', { name: 'Ver todos os estudantes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Todas as turmas' })).toBeVisible();
  await nav(page, 'Início').click();
  await page.getByRole('button', { name: /Sinalizados no conselho sem apoio/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Conselho da turma/ })).toBeVisible();
});

test('novo registro rápido valida campos e salva na linha do tempo', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await page.getByRole('region', { name: 'O que você quer fazer?' }).getByRole('button', { name: /Registrar conversa ou reunião/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo registro' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog.getByText('Escolha o estudante.')).toBeVisible();
  await expect(dialog.getByText('Informe um resumo objetivo com pelo menos 5 caracteres.')).toBeVisible();

  await dialog.getByRole('searchbox', { name: 'Estudante', exact: true }).fill('zzz');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog.getByText('Nenhum estudante corresponde à busca. Ajuste o nome ou a turma.')).toBeVisible();
  await dialog.getByRole('searchbox', { name: 'Estudante', exact: true }).fill('');
  await dialog.getByLabel('Escolher estudante da lista').selectOption('demo-student-4');

  const tomorrow = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('sv-SE'); });
  await dialog.getByLabel('Data do atendimento').fill(tomorrow);
  await dialog.getByLabel('O que foi conversado').fill('Conversa inicial sobre rotina de estudos.');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog.getByText('A data do atendimento não pode estar no futuro.')).toBeVisible();

  const today = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
  await dialog.getByLabel('Data do atendimento').fill(today);
  await dialog.getByLabel('Prazo').fill('2020-01-01');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog.getByText('Descreva o próximo passo ou apague o prazo.')).toBeVisible();
  await dialog.getByLabel('O que ficou combinado').fill('Montar um cronograma semanal.');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(dialog.getByText('O prazo não pode ser anterior à data do atendimento.')).toBeVisible();
  await dialog.getByLabel('Prazo').fill(tomorrow);
  await dialog.getByLabel('Responsável', { exact: true }).selectOption('Prof. Alex Vale');
  await dialog.getByRole('button', { name: 'Salvar registro' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Registro salvo para Ravi Luar.' })).toBeVisible();
  const followUps = page.getByRole('region', { name: 'Próximos passos' });
  await expect(followUps.getByText('Montar um cronograma semanal.')).toBeVisible();
  await expect(followUps.getByRole('status')).toHaveText('4 próximos passos');
  await page.getByRole('button', { name: 'Fechar aviso' }).click();
  await expect(page.getByText('Registro salvo para Ravi Luar.')).toHaveCount(0);
  await expect(topbar(page)).toContainText('Apresentação · dados fictícios');
});

test('celular: menu lateral navega, fecha com Escape e não há rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await noHorizontalScroll(page, 390);
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu de navegação' });
  await expect(menu.getByRole('img', { name: 'Colégio Positivo Internacional' })).toHaveJSProperty('complete', true);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  await menu.getByRole('button', { name: /^Turmas/ }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Todas as turmas' })).toBeVisible();
  await noHorizontalScroll(page, 390);
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  await menu.getByRole('button', { name: /^Conselho/ }).click();
  await noHorizontalScroll(page, 390);
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  await menu.getByRole('button', { name: /^Relatórios/ }).click();
  await noHorizontalScroll(page, 390);
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click();
  await menu.getByRole('button', { name: /^Administração/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dados, cadastro e controle de acesso' })).toBeVisible();
  await noHorizontalScroll(page, 390);
});
