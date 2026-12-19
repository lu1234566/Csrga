import { test, expect, type Page } from '@playwright/test';
import { STUDENT_HEADERS } from '../src/lib/studentRegistration';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { importVault, nav, reloadAndUnlock, saveVault } from './helpers';

const openAdminTab = async (page: Page, tab: string | RegExp) => {
  await nav(page, 'Administração').click();
  await page.getByRole('tab', { name: tab }).click();
};

test('cadastro individual: erros por campo, etapa sem turma, RA duplicado e sucesso', async ({ page }) => {
  await page.goto('/');
  await openAdminTab(page, 'Estudantes');
  const registration = page.getByRole('region', { name: 'Cadastro de estudantes' });
  const form = registration.getByRole('form', { name: 'Novo estudante' });
  await form.getByLabel('Ano letivo').fill('');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByLabel('Nome completo')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('Nome completo')).toBeFocused();
  await expect(form.getByText('RA: 4 a 24 letras, números ou hífens.')).toBeVisible();
  await expect(form.getByText('Turma inválida.')).toBeVisible();
  await expect(form.getByText('Ano letivo: 2024 a 2035.')).toBeVisible();

  await form.getByLabel('Nome completo').fill('Aluna Fictícia Individual');
  await expect(form.getByLabel('Nome completo')).not.toHaveAttribute('aria-invalid', 'true');
  await form.getByRole('textbox', { name: 'RA', exact: true }).fill('TEST-1234');
  await form.getByLabel('Ano letivo').fill('2026');
  await expect(form.getByLabel('Etapa')).toBeDisabled();
  await form.getByLabel('Turma').selectOption('1MIN1');
  await expect(form.getByLabel('Etapa')).toHaveValue('MYP');
  await form.getByLabel('Turma').selectOption('SEM_TURMA');
  await expect(form.getByLabel('Etapa')).toBeEnabled();
  await form.getByLabel('Etapa').selectOption('');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByLabel('Etapa')).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel('Etapa').selectOption('DP');
  await form.getByLabel('E-mail institucional').fill('isso-nao-e-email');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByText('E-mail inválido.')).toBeVisible();
  await form.getByLabel('E-mail institucional').fill('');
  await form.getByText('Interesses, clubs e olimpíadas (opcional)').click();
  await form.getByLabel('Áreas de interesse').fill('Robótica | Música');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(registration.getByRole('status')).toContainText('1 estudante(s)');
  await expect(form.getByLabel('Nome completo')).toHaveValue('');
  await expect(form.getByLabel('Turma')).toHaveValue('SEM_TURMA');

  await form.getByLabel('Nome completo').fill('Outra Pessoa Fictícia');
  await form.getByRole('textbox', { name: 'RA', exact: true }).fill('TEST-1234');
  await form.getByLabel('Etapa').selectOption('DP');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByText('RA já cadastrado ou repetido no lote.')).toBeVisible();

  // O estudante novo aparece na Turma com os interesses pesquisáveis.
  await nav(page, 'Turmas').click();
  await page.getByLabel('Buscar na turma').fill('robótica');
  await expect(page.getByRole('button', { name: 'Aluna Fictícia Individual', exact: true })).toBeVisible();
});

test('cadastro por planilha: prévia, importação e bloqueio de duplicados', async ({ page }) => {
  await page.goto('/');
  await openAdminTab(page, 'Estudantes');
  const registration = page.getByRole('region', { name: 'Cadastro de estudantes' });
  await registration.getByRole('button', { name: 'Importar planilha' }).click();
  const csv = STUDENT_HEADERS.join(';') + '\nAluno Fictício Lote;TEST-5678;;2MIN1;2027;DP;ativo;;;\n';
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'teste.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(registration.getByText('1 válidas')).toBeVisible();
  await expect(registration.getByRole('list', { name: 'Prévia da importação' })).toContainText('Pronto para cadastrar');
  await registration.getByRole('button', { name: 'Confirmar importação de 1 estudantes' }).click();
  await expect(registration.getByRole('status')).toContainText('1 estudante(s)');
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'teste.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(registration.getByText('1 com pendências')).toBeVisible();
  await expect(registration.getByText('RA já cadastrado ou repetido no lote.')).toBeVisible();
  await expect(registration.getByRole('button', { name: 'Confirmar importação de 1 estudantes' })).toBeDisabled();
  await registration.getByRole('button', { name: 'Descartar arquivo' }).click();
  await expect(registration.getByRole('list', { name: 'Prévia da importação' })).toHaveCount(0);
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'ruim.csv', mimeType: 'text/csv', buffer: Buffer.from('coluna;errada\nx;y\n') });
  await expect(registration.getByRole('alert')).toContainText('Cabeçalhos inválidos');
});

test('cadastro pela Turma abre em diálogo e fecha ao concluir', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Turmas').click();
  await page.locator('#class-select').selectOption('2MIN1');
  await page.getByRole('button', { name: 'Cadastrar estudante' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cadastrar estudante' });
  await expect(dialog.getByLabel('Turma')).toHaveValue('2MIN1');
  await dialog.getByLabel('Nome completo').fill('Estudante Fictício Diálogo');
  await dialog.getByRole('textbox', { name: 'RA', exact: true }).fill('TEST-9012');
  await dialog.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(dialog.getByRole('status')).toContainText('1 estudante(s)');
  await dialog.getByRole('button', { name: 'Concluir' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Estudante Fictício Diálogo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cadastrar estudante' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('perfis: testar perfil pela tabela troca a visão; auditoria restrita', async ({ page }) => {
  await page.goto('/');
  await openAdminTab(page, /^Perfis e auditoria/);
  await expect(page.getByRole('heading', { name: 'O que cada perfil vê e pode fazer' })).toBeVisible();
  await page.getByRole('row', { name: /^Mentor/ }).getByRole('button', { name: 'Testar perfil' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Visão alterada para' })).toBeVisible();
  await expect(page.locator('#role-switcher')).toHaveValue('mentor');
  await expect(nav(page, 'Administração')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
});

test('conferência das planilhas: resumo sem dados individuais e revisão manual', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await openAdminTab(page, 'Conferência das planilhas');
  const center = page.getByRole('region', { name: 'Conferência das planilhas' });
  const summary = page.getByRole('article', { name: 'Resumo sem dados individuais' });
  await expect(summary).toContainText('Exemplo fictício');
  await expect(summary).not.toContainText('Lia Horizonte');
  await expect(summary).not.toContainText('docs.google.com');
  await page.emulateMedia({ media: 'print' });
  await expect(summary).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir resumo sem nomes' })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await center.getByRole('button', { name: 'Revisar pendências' }).click();
  await expect(center.getByText('O rótulo do vínculo menciona outro estudante.', { exact: true })).toBeVisible();
  await center.getByRole('button', { name: 'Acesso aos links' }).click();
  await expect(center.getByRole('link', { name: /abrir referência/i })).toHaveCount(0);
  await center.getByRole('combobox', { name: 'Resultado de Lia Horizonte', exact: true }).selectOption('opens');
  await center.getByRole('combobox', { name: 'Resultado de acesso', exact: true }).selectOption('unreviewed');
  await expect(center.getByText('Theo Ipê · 2MIN1', { exact: true })).toBeVisible();
  await expect(center.getByRole('combobox', { name: 'Resultado de Lia Horizonte', exact: true })).toHaveCount(0);
  await center.getByRole('button', { name: 'Resumo da importação' }).click();
  await expect(summary.getByText('Abriu para a conta testada:', { exact: false })).toContainText('1');
  await expect(summary).not.toContainText('Lia Horizonte');
});

test('conferência: resultado manual fica no cofre depois de salvar e desbloquear', async ({ page }) => {
  const base = syntheticPrivateBase(); const s = base.students[0];
  base.legacyLinks.push({ id: 'doc-teste', studentId: s.id, classCode: s.classCode, title: 'Só para simulação',
    category: 'Conversa com Mentor', googleDocUrl: 'https://docs.google.com/document/d/FICTICIO_TESTE/edit?token=remover', migratedAt: '2026-04-01' });
  await importVault(page, base);
  await openAdminTab(page, 'Conferência das planilhas');
  await page.getByRole('button', { name: 'Acesso aos links', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Abrir referência no Google Docs' })).toHaveAttribute('href', 'https://docs.google.com/document/d/FICTICIO_TESTE/edit');
  await page.getByRole('combobox', { name: 'Resultado de Pessoa Fictícia', exact: true }).selectOption('denied');
  await saveVault(page);
  await reloadAndUnlock(page);
  await openAdminTab(page, 'Conferência das planilhas');
  await page.getByRole('button', { name: 'Acesso aos links', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Resultado de Pessoa Fictícia', exact: true })).toHaveValue('denied');
});
