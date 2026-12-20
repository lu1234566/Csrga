import { test, expect } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { importVault, nav, PASSWORD, reloadAndUnlock, topbar, vaultFile } from './helpers';

test('cofre: validações do formulário, bloqueio no reload e recuperação com a senha', async ({ page }) => {
  await page.goto('/');
  await expect(topbar(page)).toContainText('Demonstração · dados fictícios');
  await topbar(page).getByRole('button', { name: 'Usar base real' }).click();
  await expect(nav(page, 'Administração')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: 'Base de dados e cofre' })).toHaveAttribute('aria-selected', 'true');
  const form = page.getByRole('form', { name: 'Importar base real' });
  await form.getByRole('button', { name: 'Importar e salvar base real' }).click();
  await expect(form.getByText('Escolha o arquivo JSON da base real.')).toBeVisible();
  await form.getByLabel('Base real (JSON)').setInputFiles(vaultFile());
  await form.getByLabel('Senha do cofre').fill('curta');
  await form.getByLabel('Confirmar senha').fill('outra');
  await form.getByRole('button', { name: 'Importar e salvar base real' }).click();
  await expect(form.getByText('A senha precisa de pelo menos 12 caracteres.')).toBeVisible();
  await expect(form.getByText('As senhas não coincidem.')).toBeVisible();
  await form.getByLabel('Senha do cofre').fill(PASSWORD);
  await form.getByLabel('Confirmar senha').fill(PASSWORD);
  await form.getByRole('button', { name: 'Importar e salvar base real' }).click();

  await expect(topbar(page).getByRole('button', { name: 'Bloquear base', exact: true })).toBeVisible();
  await expect(topbar(page)).toContainText('Base real · cofre local');
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  await nav(page, 'Turmas').click();
  await expect(page.getByRole('button', { name: 'Pessoa Fictícia', exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText('Pessoa Fictícia', { exact: true })).toHaveCount(0);
  await topbar(page).getByRole('button', { name: 'Desbloquear base real' }).click();
  const unlock = page.getByRole('form', { name: 'Desbloquear base real' });
  await expect(unlock.getByLabel('Base real (JSON)')).toHaveCount(0);
  await unlock.getByLabel('Senha do cofre').fill('senha-errada-mas-longa');
  await unlock.getByRole('button', { name: 'Desbloquear base real' }).click();
  await expect(page.getByText('Senha incorreta ou arquivo local corrompido.')).toBeVisible();
  await unlock.getByLabel('Senha do cofre').fill(PASSWORD);
  await unlock.getByRole('button', { name: 'Desbloquear base real' }).click();
  await expect(page.locator('#role-switcher')).toBeDisabled();
  await nav(page, 'Turmas').click();
  await expect(page.getByRole('button', { name: 'Pessoa Fictícia', exact: true })).toBeVisible();

  // Bloquear volta à demonstração.
  await topbar(page).getByRole('button', { name: 'Bloquear base', exact: true }).click();
  await expect(topbar(page)).toContainText('Demonstração · dados fictícios');
  await expect(page.getByText('Pessoa Fictícia', { exact: true })).toHaveCount(0);
});

test('cofre: registro na ficha fica salvo depois de recarregar', async ({ page }) => {
  await importVault(page);
  await nav(page, 'Estudante').click();
  await page.getByRole('button', { name: /Pessoa Fictícia/ }).click();
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  const form = page.getByRole('region', { name: 'Novo registro na linha do tempo' });
  await form.getByLabel('O que foi conversado').fill('Conversa fictícia guardada no cofre.');
  await form.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(topbar(page).getByText('Alterações não salvas', { exact: true })).toBeVisible();
  await topbar(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(topbar(page).getByText('Alterações não salvas', { exact: true })).toHaveCount(0);
  await reloadAndUnlock(page);
  await nav(page, 'Estudante').click();
  await page.getByRole('button', { name: /Pessoa Fictícia/ }).click();
  await expect(page.getByTestId('student-timeline-list')).toContainText('Conversa fictícia guardada no cofre.');
});

test('cofre vincula transcrição fictícia e a mantém fora da pauta familiar', async ({ page }) => {
  const dataset = syntheticPrivateBase();
  dataset.sourceInfo!.sourcePolicy = 'separated-v1';
  dataset.legacyLinks = [{ id: 'doc-demo', studentId: 'synthetic', classCode: 'SEM_TURMA', category: 'Conversa com Mentor', title: 'Documento fictício', googleDocUrl: 'https://docs.google.com/document/d/demo_doc/edit', migratedAt: '' }];
  dataset.documentSnapshots = [{ linkId: 'doc-demo', studentId: 'synthetic', documentId: 'demo_doc', checkedAt: '2026-12-15', status: 'read', identity: 'title_match', title: 'Pessoa Fictícia', text: 'Relato bruto de teste.', dateMentions: ['03/12/2026'], hasContent: true }];
  await importVault(page, dataset);
  await nav(page, 'Turmas').click();
  await page.getByRole('button', { name: 'Pessoa Fictícia', exact: true }).click();
  await page.getByRole('tab', { name: 'Documentos (1)' }).click();
  await page.getByText('Ler documento — texto de origem').click();
  await expect(page.getByText('Relato bruto de teste.')).toBeVisible();
  await expect(page.getByText(/Datas citadas: 03\/12\/2026/)).toBeVisible();
  const review = page.getByRole('form', { name: 'Revisar documento para a linha do tempo' });
  const save = review.getByRole('button', { name: 'Registrar resumo interno' });
  await expect(review.getByText('Depois de salvar o registro, use "Salvar alterações" para gravá-lo no cofre.')).toBeVisible();
  await expect(review.getByTestId('doc-review-existing')).toHaveCount(0);
  await expect(save).toBeDisabled();
  await review.getByLabel('Data confirmada do relato').fill('2026-12-03');
  await review.getByLabel('Resumo revisado').fill('Síntese conferida para reunião interna.');
  await expect(save).toBeDisabled();
  await review.getByRole('checkbox').check();
  await save.click();
  await expect(page.getByTestId('student-timeline-list')).toContainText('Síntese conferida para reunião interna.');
  await page.getByRole('tab', { name: 'Documentos (1)' }).click();
  await expect(page.getByText(/1 resumo registrado/)).toBeVisible();
  await page.getByText('Ler documento — texto de origem').click();
  await expect(review.getByTestId('doc-review-existing')).toContainText('Já registrados deste documento: 03/12/2026');
  await topbar(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(topbar(page).getByText('Alterações não salvas', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Relatório PDF' }).click();
  const preview = page.getByRole('article', { name: 'Prévia do relatório individual' });
  await expect(preview.getByText('Relato bruto de teste.')).toHaveCount(0);
  await expect(preview.getByText(/Síntese conferida/)).toHaveCount(0);
  await page.getByLabel('Destino do relatório').selectOption('staff');
  await expect(preview.getByText(/Síntese conferida/)).toBeVisible();
  await expect(preview.getByText('Relato bruto de teste.')).toHaveCount(0);
  await page.getByLabel('Destino do relatório').selectOption('source');
  await expect(preview.getByText(/Relato bruto de teste/)).toBeVisible();
});
