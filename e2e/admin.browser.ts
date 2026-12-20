import { test, expect, type Page } from '@playwright/test';
import { STUDENT_HEADERS } from '../src/lib/studentRegistration';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { importVault, nav, reloadAndUnlock, saveVault } from './helpers';

const openAdminTab = async (page: Page, tab: string | RegExp) => {
  await nav(page, 'Administração').click();
  await page.getByRole('tab', { name: tab }).click();
};

/** Abre Administração › Estudantes e a janela de cadastro na aba pedida. */
const openRegistration = async (page: Page, button: 'Cadastrar estudante' | 'Importar planilha' = 'Cadastrar estudante') => {
  await openAdminTab(page, 'Estudantes');
  await page.getByRole('region', { name: 'Estudantes', exact: true }).getByRole('button', { name: button }).click();
  const dialog = page.getByRole('dialog', { name: 'Cadastrar estudante' });
  return { dialog, registration: dialog.getByRole('region', { name: 'Cadastro de estudantes' }) };
};
const directory = (page: Page) => page.getByRole('region', { name: 'Estudantes', exact: true });

test('cadastro individual: erros por campo, RA opcional, etapa sem turma, duplicados e sucesso', async ({ page }) => {
  await page.goto('/');
  const { dialog, registration } = await openRegistration(page);
  const form = registration.getByRole('form', { name: 'Novo estudante' });
  await form.getByLabel('Ano letivo').fill('');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByLabel('Nome completo')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('Nome completo')).toBeFocused();
  await expect(form.getByText('Turma inválida.')).toBeVisible();
  await expect(form.getByText('Ano letivo: 2024 a 2035.')).toBeVisible();
  await expect(form.getByRole('textbox', { name: 'RA (opcional)' })).not.toHaveAttribute('aria-invalid', 'true');

  await form.getByLabel('Nome completo').fill('Aluna Fictícia Individual');
  await expect(form.getByLabel('Nome completo')).not.toHaveAttribute('aria-invalid', 'true');
  await form.getByRole('textbox', { name: 'RA (opcional)' }).fill('12');
  await form.getByLabel('Ano letivo').fill('2026');
  await expect(form.getByLabel('Etapa')).toBeDisabled();
  await form.getByLabel('Turma').selectOption('1MIN1');
  await expect(form.getByLabel('Etapa')).toHaveValue('MYP');
  await form.getByLabel('Turma').selectOption('SEM_TURMA');
  await expect(form.getByLabel('Etapa')).toBeEnabled();
  await form.getByLabel('Etapa').selectOption('');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByLabel('Etapa')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByText('RA: 4 a 24 letras, números ou hífens.')).toBeVisible();
  await form.getByRole('textbox', { name: 'RA (opcional)' }).fill('');
  await form.getByLabel('Etapa').selectOption('DP');
  await form.getByLabel('E-mail institucional').fill('isso-nao-e-email');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByText('E-mail inválido.')).toBeVisible();
  await form.getByLabel('E-mail institucional').fill('aluna.individual@escola.invalid');
  await form.getByText('Interesses, clubs e olimpíadas (opcional)').click();
  await form.getByLabel('Áreas de interesse').fill('Robótica | Música');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(registration.getByRole('status')).toContainText('Aluna Fictícia Individual cadastrado(a).');
  await expect(form.getByLabel('Nome completo')).toHaveValue('');
  await expect(form.getByLabel('Turma')).toHaveValue('SEM_TURMA');

  // Mesmo e-mail e mesmo nome na mesma turma e ano são barrados, mesmo sem RA.
  await form.getByLabel('Nome completo').fill('Aluna Fictícia Individual');
  await form.getByLabel('E-mail institucional').fill('aluna.individual@escola.invalid');
  await form.getByLabel('Etapa').selectOption('DP');
  await form.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(form.getByText('E-mail já cadastrado ou repetido no lote.')).toBeVisible();
  await expect(form.getByText(/Mesmo nome, turma e ano já encontrado/)).toBeVisible();

  // A nova estudante entra na lista da Administração e na Turma, com os interesses pesquisáveis.
  await dialog.getByRole('button', { name: 'Fechar cadastrar estudante' }).click();
  await directory(page).getByLabel('Buscar estudante').fill('aluna.individual');
  await expect(directory(page).getByRole('row', { name: /Aluna Fictícia Individual/ })).toContainText('Sem turma');
  await expect(directory(page).getByRole('row', { name: /Aluna Fictícia Individual/ })).toContainText('—');
  await nav(page, 'Turmas').click();
  await page.getByLabel('Buscar na turma').fill('robótica');
  await expect(page.getByRole('button', { name: 'Aluna Fictícia Individual', exact: true })).toBeVisible();
});

test('cadastro por planilha: prévia, importação e bloqueio de duplicados', async ({ page }) => {
  await page.goto('/');
  const { registration } = await openRegistration(page, 'Importar planilha');
  await expect(registration.getByRole('button', { name: 'Importar planilha' })).toHaveAttribute('aria-pressed', 'true');
  const csv = STUDENT_HEADERS.join(';') + '\nAluno Fictício Lote;TEST-5678;;2MIN1;2027;DP;ativo;;;\nAluna Fictícia Sem RA;;;2MIN1;2027;DP;;;;\n';
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'teste.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(registration.getByText('2 válidas')).toBeVisible();
  await expect(registration.getByRole('list', { name: 'Prévia da importação' })).toContainText('Pronto para cadastrar');
  await registration.getByRole('button', { name: 'Confirmar importação de 2 estudantes' }).click();
  await expect(registration.getByRole('status')).toContainText('2 estudante(s)');
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'teste.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(registration.getByText('2 com pendências')).toBeVisible();
  await expect(registration.getByText('RA já cadastrado ou repetido no lote.')).toBeVisible();
  await expect(registration.getByRole('button', { name: 'Confirmar importação de 2 estudantes' })).toBeDisabled();
  await registration.getByRole('button', { name: 'Descartar arquivo' }).click();
  await expect(registration.getByRole('list', { name: 'Prévia da importação' })).toHaveCount(0);
  await registration.getByLabel('Selecionar planilha').setInputFiles({ name: 'ruim.csv', mimeType: 'text/csv', buffer: Buffer.from('coluna;errada\nx;y\n') });
  await expect(registration.getByRole('alert')).toContainText('Cabeçalhos inválidos');
});

test('cadastro pela Turma abre em diálogo, sem RA, e leva à ficha nova', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Turmas').click();
  await page.locator('#class-select').selectOption('2MIN1');
  await page.getByRole('button', { name: 'Cadastrar estudante' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cadastrar estudante' });
  await expect(dialog.getByLabel('Turma')).toHaveValue('2MIN1');
  await dialog.getByLabel('Nome completo').fill('Estudante Fictício Diálogo');
  await dialog.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(dialog.getByRole('status')).toContainText('Estudante Fictício Diálogo cadastrado(a).');
  await dialog.getByRole('button', { name: 'Concluir' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Estudante Fictício Diálogo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cadastrar estudante' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Cadastrar estudante' }).click();
  await dialog.getByLabel('Nome completo').fill('Outro Estudante Fictício');
  await dialog.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await dialog.getByRole('button', { name: 'Abrir ficha' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Outro Estudante Fictício' })).toBeVisible();
  await expect(page.locator('.student-head .page-kicker')).toHaveText('2MIN1 · DP');
});

test('edição pela lista: corrige nome, muda de turma e marca transferência', async ({ page }) => {
  await page.goto('/');
  await openAdminTab(page, 'Estudantes');
  await directory(page).getByLabel('Buscar estudante').fill('arthur mendes');
  await directory(page).getByRole('button', { name: 'Editar cadastro de Arthur Mendes' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar cadastro' });
  const form = dialog.getByRole('form', { name: 'Editar cadastro' });
  await expect(form.getByLabel('Nome completo')).toHaveValue('Arthur Mendes');
  await expect(form.getByLabel('Turma')).toHaveValue('1MIN1');
  await expect(form.getByText('Este cadastro já tem histórico e não pode ser excluído.', { exact: false })).toBeVisible();
  await expect(form.getByRole('button', { name: 'Excluir cadastro' })).toHaveCount(0);

  await form.getByLabel('Nome completo').fill('');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(form.getByLabel('Nome completo')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('Nome completo')).toBeFocused();
  await form.getByLabel('Nome completo').fill('Arthur Mendes Fictício');
  await form.getByRole('textbox', { name: 'RA (opcional)' }).fill('RA26001');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(form.getByText('RA já cadastrado ou repetido no lote.')).toBeVisible();
  await form.getByRole('textbox', { name: 'RA (opcional)' }).fill('RA26002');
  await form.getByLabel('Turma').selectOption('2MIN1');
  await expect(form.getByLabel('Etapa')).toHaveValue('DP');
  await expect(form.getByText('Ao mudar de turma, projetos, apoios e documentos acompanham o estudante.', { exact: false })).toBeVisible();
  await form.getByLabel('Situação').selectOption('transferido');
  await form.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Cadastro de Arthur Mendes Fictício atualizado (nome, turma, etapa, situação).' })).toBeVisible();

  await directory(page).getByLabel('Buscar estudante').fill('arthur');
  const row = directory(page).getByRole('row', { name: /Arthur Mendes Fictício/ });
  await expect(row).toContainText('2MIN1 · DP');
  await expect(row).toContainText('Transferido');
  await directory(page).getByLabel('Situação').selectOption('ativo');
  await expect(row).toHaveCount(0);
  await directory(page).getByLabel('Situação').selectOption('transferido');
  await row.getByRole('button', { name: 'Abrir ficha de Arthur Mendes Fictício' }).click();
  await expect(page.locator('.student-head .page-kicker')).toHaveText('2MIN1 · DP · RA RA26002 · transferido');

  await openAdminTab(page, /^Perfis e auditoria/);
  await expect(page.getByText('Cadastro atualizado: nome, turma, etapa, situação.')).toBeVisible();
});

test('ficha e busca: editar cadastro, cadastrar quem não foi encontrado e excluir cadastro feito por engano', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Estudante').click();
  await page.getByLabel('Buscar estudante').fill('Pessoa Que Não Existe');
  await page.getByRole('button', { name: 'cadastre aqui' }).click();
  const create = page.getByRole('dialog', { name: 'Cadastrar estudante' });
  await create.getByLabel('Nome completo').fill('Cadastro Por Engano');
  await create.getByLabel('Turma').selectOption('3MIN1');
  await create.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await create.getByRole('button', { name: 'Abrir ficha' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cadastro Por Engano' })).toBeVisible();

  await page.getByRole('button', { name: 'Editar cadastro' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar cadastro' });
  await edit.getByRole('button', { name: 'Cancelar' }).click();
  await expect(edit).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar cadastro' }).click();
  await edit.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nenhuma mudança no cadastro.' })).toBeVisible();

  await page.getByRole('button', { name: 'Editar cadastro' }).click();
  page.once('dialog', confirm => { expect(confirm.message()).toContain('Excluir o cadastro de Cadastro Por Engano'); void confirm.accept(); });
  await edit.getByRole('button', { name: 'Excluir cadastro' }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Cadastro de Cadastro Por Engano excluído.' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Abrir a ficha de um estudante' })).toBeVisible();
  await page.getByLabel('Buscar estudante').fill('Cadastro Por Engano');
  await expect(page.getByText('Nenhum estudante encontrado')).toBeVisible();

  // Outros perfis não veem cadastro nem edição.
  await page.locator('#role-switcher').selectOption('mentor');
  await nav(page, 'Estudante').click();
  await expect(page.getByRole('button', { name: 'Cadastrar estudante' })).toHaveCount(0);
  await page.getByLabel('Buscar estudante').fill('Helena');
  await page.getByRole('button', { name: /Helena Carvalho Cavalcanti/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Helena Carvalho Cavalcanti' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar cadastro' })).toHaveCount(0);
});

test('cofre: cadastro e edição continuam depois de salvar e desbloquear', async ({ page }) => {
  await importVault(page);
  const { dialog } = await openRegistration(page);
  await dialog.getByLabel('Nome completo').fill('Pessoa Nova Fictícia');
  await dialog.getByLabel('Turma').selectOption('2MIN2');
  await dialog.getByRole('button', { name: 'Confirmar cadastro' }).click();
  await expect(dialog.getByRole('status')).toContainText('Salve as alterações no cofre.');
  await dialog.getByRole('button', { name: 'Concluir' }).click();
  await directory(page).getByRole('button', { name: 'Editar cadastro de Pessoa Fictícia' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar cadastro' });
  await expect(edit.getByRole('button', { name: 'Excluir cadastro' })).toHaveCount(1);
  await edit.getByLabel('E-mail institucional').fill('pessoa.ficticia@escola.invalid');
  await edit.getByRole('button', { name: 'Salvar alterações' }).click();
  await saveVault(page);
  await reloadAndUnlock(page);
  await openAdminTab(page, 'Estudantes');
  await expect(directory(page)).toContainText('2 na base aberta');
  await expect(directory(page).getByRole('row', { name: /Pessoa Nova Fictícia/ })).toContainText('2MIN2 · DP');
  await expect(directory(page).getByRole('row', { name: /^Pessoa Fictícia/ })).toContainText('pessoa.ficticia@escola.invalid');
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
