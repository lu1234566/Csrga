import { test, expect } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { importVault, nav, presentationStep, reloadAndUnlock, saveVault } from './helpers';

const inDays = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('sv-SE'); };

test('conselho: convocação, decisão registrada e editada aparece na pauta e nos próximos passos', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await presentationStep(page, '4. Conselho').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Conselho da turma 2MIN1' })).toBeVisible();
  await expect(page.getByLabel('Turma do conselho')).toHaveValue('2MIN1');

  const queue = page.getByRole('region', { name: 'Sinalizados sem apoio' });
  await expect(queue.getByRole('button', { name: 'Theo Ipê' })).toBeVisible();
  await queue.getByLabel('Disciplina').fill('Matemática');
  await queue.getByRole('button', { name: 'Convocar para apoio' }).click();
  await expect(queue.getByText('Todos os estudantes com sinalização de conselho já possuem apoio registrado.')).toBeVisible();

  const closing = page.getByRole('region', { name: 'Fechamento do conselho' });
  const preview = page.getByRole('region', { name: 'Decisões na pauta' });
  await closing.getByRole('button', { name: 'Nova decisão' }).click();
  await closing.getByLabel('Estudante da decisão').selectOption('demo-student-3');
  await closing.getByLabel('Trimestre da decisão').selectOption('3');
  await closing.getByLabel('Disciplina (opcional)').fill('Ciências');
  await closing.getByLabel('Decisão do conselho', { exact: true }).fill('Revisar a estratégia do projeto de pesquisa');
  await closing.getByLabel('Próxima ação').fill('Agendar uma devolutiva individual');
  // Com equipe cadastrada, o responsável vem de uma lista; quem não é da equipe entra por "Outra pessoa".
  const owner = closing.getByLabel('Responsável pela ação', { exact: true });
  await expect(owner.locator('option', { hasText: 'Prof. Alex Vale' })).toHaveCount(1);
  await owner.selectOption('@outra-pessoa');
  await closing.getByLabel('Responsável pela ação: nome de outra pessoa').fill('Equipe de ciências');
  await closing.getByLabel('Prazo da ação').fill(inDays(10));
  await closing.getByRole('button', { name: 'Registrar decisão' }).click();
  await expect(preview).toContainText('Agendar uma devolutiva individual');
  await expect(preview).toContainText('Equipe de ciências');
  await closing.getByRole('button', { name: 'Editar decisão' }).click();
  await expect(owner).toHaveValue('@outra-pessoa');
  await closing.getByLabel('Responsável pela ação: nome de outra pessoa').fill('Supervisão de projetos');
  await closing.getByRole('button', { name: 'Salvar edição' }).click();
  await expect(preview).toContainText('Supervisão de projetos');
  await expect(preview.getByText(/Agendar uma devolutiva/)).toHaveCount(1);

  await page.emulateMedia({ media: 'print' });
  await expect(closing).toBeHidden();
  await expect(preview).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  await nav(page, 'Início').click();
  const followUps = page.getByRole('region', { name: 'Próximos passos' });
  const item = followUps.getByRole('listitem').filter({ hasText: 'Agendar uma devolutiva individual' });
  await expect(item).toContainText('Responsável: Supervisão de projetos');
  await expect(item.getByRole('button', { name: 'Abrir ficha de Nina Vale' })).toBeVisible();

  await nav(page, 'Conselho').click();
  await closing.getByRole('button', { name: 'Concluir decisão' }).click();
  await expect(preview).toContainText('Concluída');
  await expect(closing.getByRole('button', { name: 'Concluir decisão' })).toHaveCount(0);
  await nav(page, 'Início').click();
  await expect(followUps.getByText('Agendar uma devolutiva individual')).toHaveCount(0);
});

test('conselho: mentor vê a pauta mas não registra decisões; trocar de turma atualiza a pauta', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await page.locator('#role-switcher').selectOption('mentor');
  await nav(page, 'Conselho').click();
  await page.getByLabel('Turma do conselho').selectOption('1MIN1');
  await expect(page.getByRole('heading', { level: 1, name: 'Conselho da turma 1MIN1' })).toBeVisible();
  await expect(page.getByTestId('printable-report-preview')).toContainText('Lia Horizonte');
  await expect(page.getByTestId('printable-report-preview')).not.toContainText('Theo Ipê');
  await expect(page.getByRole('region', { name: 'Fechamento do conselho' }).getByRole('button', { name: 'Nova decisão' })).toHaveCount(0);
});

test('cofre guarda decisão do conselho após salvar, recarregar e desbloquear', async ({ page }) => {
  const base = syntheticPrivateBase();
  const turma = base.students[0].classCode;
  await importVault(page, base);
  await nav(page, 'Conselho').click();
  await page.getByLabel('Turma do conselho').selectOption(turma);
  const closing = page.getByRole('region', { name: 'Fechamento do conselho' });
  await closing.getByRole('button', { name: 'Nova decisão' }).click();
  await closing.getByLabel('Trimestre da decisão').selectOption('3');
  await closing.getByLabel('Decisão do conselho', { exact: true }).fill('Manter acompanhamento de leitura');
  await closing.getByLabel('Próxima ação').fill('Confirmar devolutiva com a mentoria');
  await closing.getByLabel('Responsável pela ação').fill('Mentoria fictícia');
  await closing.getByRole('button', { name: 'Registrar decisão' }).click();
  await saveVault(page);
  await reloadAndUnlock(page);
  await nav(page, 'Conselho').click();
  await page.getByLabel('Turma do conselho').selectOption(turma);
  await expect(page.getByRole('region', { name: 'Decisões na pauta' })).toContainText('Confirmar devolutiva com a mentoria');
});
