import { test, expect, type Page } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import { importVault, label, nav, noHorizontalScroll, reloadAndUnlock, saveVault, topbar } from './helpers';

const whoChip = (page: Page) => topbar(page).getByRole('button', { name: /^(Quem está usando\?|Você está como .+\. Trocar pessoa)$/ });
const picker = (page: Page) => page.getByRole('dialog', { name: 'Quem está usando?' });

async function chooseMe(page: Page, name: string) {
  await whoChip(page).click();
  await picker(page).getByRole('button', { name: new RegExp('^' + name.replace('.', '\\.')) }).click();
  await expect(picker(page)).toHaveCount(0);
  await expect(topbar(page).getByRole('button', { name: `Você está como ${name}. Trocar pessoa` })).toBeVisible();
}

test('quem está usando: Meu trabalho, assumir um próximo passo e lembrar a pessoa neste computador', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  await expect(page.getByText('Escolha o seu nome para ver primeiro o que está com você.')).toBeVisible();

  // Escolha pela faixa do Início, que abre a mesma lista do topo.
  await page.getByRole('button', { name: 'Escolher meu nome' }).click();
  await expect(picker(page).getByRole('list', { name: 'Pessoas da equipe' }).getByRole('listitem')).toHaveCount(5);
  await picker(page).getByRole('button', { name: 'Agora não' }).click();
  await expect(picker(page)).toHaveCount(0);

  await chooseMe(page, 'Profa. Camila Nogueira');
  await expect(page.getByRole('status').filter({ hasText: 'Olá, Camila! O Início agora mostra o seu trabalho.' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Seu trabalho hoje' })).toBeVisible();
  await expect(page.getByText('Profa. Camila Nogueira · Mentoria · 1MIN1')).toBeVisible();
  await expect(page.getByRole('group', { name: 'O que mostrar no Início' }).getByRole('button', { name: 'Meu trabalho' })).toHaveAttribute('aria-pressed', 'true');

  // Só o que está com ela ou sem responsável na turma dela.
  const mine = page.getByRole('region', { name: 'Meus próximos passos' });
  const items = mine.getByRole('listitem');
  await expect(items.first()).toBeVisible();
  for (const text of await items.allInnerTexts()) {
    expect(text).toMatch(/^1MIN1 ·/);
    expect(text).toMatch(/Responsável: Profa\. Camila Nogueira|Sem responsável/);
  }
  const classes = page.getByRole('region', { name: 'Suas turmas' });
  await expect(classes.getByRole('button', { name: /^1MIN1/ })).toBeVisible();
  await expect(classes.getByRole('button', { name: /^2MIN1/ })).toHaveCount(0);

  // Assumir passa o próximo passo para ela.
  const ownerFilter = mine.getByLabel('Responsável');
  await ownerFilter.selectOption('@unassigned');
  const assume = mine.getByRole('button', { name: /^Assumir próximo passo de / }).first();
  const student = (await assume.getAttribute('aria-label'))!.replace('Assumir próximo passo de ', '');
  const before = await mine.getByRole('status').innerText();
  await assume.click();
  await expect(page.getByRole('status').filter({ hasText: 'Este próximo passo agora está com você.' })).toBeVisible();
  await expect(mine.getByRole('status')).not.toHaveText(before);
  await ownerFilter.selectOption({ label: 'Profa. Camila Nogueira' });
  await mine.getByLabel('Buscar estudante ou turma').fill(student);
  await expect(mine.getByRole('listitem').filter({ hasText: student }).first()).toContainText('Responsável: Profa. Camila Nogueira');
  await mine.getByLabel('Buscar estudante ou turma').clear();

  // Toda a coordenação volta à visão geral.
  await page.getByRole('button', { name: 'Toda a coordenação' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Próximos passos' })).toBeVisible();
  await page.getByRole('button', { name: 'Meu trabalho' }).click();

  // Turma única: a grade já abre nela, e o seletor separa "Suas turmas".
  await nav(page, 'Turmas').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Turma 1MIN1' })).toBeVisible();
  await expect(page.locator('#class-select optgroup[label="Suas turmas"] option')).toHaveText(['1MIN1']);

  // O conselho também abre na turma dela.
  await nav(page, 'Conselho').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Conselho da turma 1MIN1' })).toBeVisible();

  // A escolha fica guardada neste navegador (só o identificador).
  expect(await page.evaluate(() => localStorage.getItem('mentoria360:quem-usa:demo'))).toBe('demo-camila');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Seu trabalho hoje' })).toBeVisible();
  await expect(topbar(page)).toContainText('Profa. Camila Nogueira');

  // Novo registro já sugere a própria pessoa como responsável.
  await page.getByRole('region', { name: 'O que você quer fazer?' }).getByRole('button', { name: /Registrar conversa ou reunião/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo registro' });
  await dialog.getByLabel('O que ficou combinado').fill('Ligar para a família.');
  const owner = dialog.getByLabel('Responsável', { exact: true });
  await expect(owner).toHaveValue('Profa. Camila Nogueira');
  await expect(owner.locator('option:checked')).toHaveText('Profa. Camila Nogueira (você) · Mentoria');
  await owner.selectOption('@outra-pessoa');
  await expect(dialog.getByLabel('Responsável: nome de outra pessoa')).toBeFocused();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  // Deixar de se identificar.
  await whoChip(page).click();
  await picker(page).getByRole('button', { name: 'Não me identificar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mentoria360:quem-usa:demo'))).toBeNull();
});

test('equipe: cadastrar, validar, editar e desativar pessoas', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Administração').click();
  await page.getByRole('tab', { name: 'Equipe (5)' }).click();
  const panel = page.getByRole('region', { name: 'Equipe que usa o Mentoria360' });
  const form = panel.getByRole('form', { name: 'Adicionar pessoa à equipe' });
  const name = form.getByLabel(label('Nome como aparece para a equipe'));
  const focus = form.getByLabel(label('Função'));

  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(form.getByText('Informe o nome com pelo menos 3 letras.')).toBeVisible();
  await expect(form.getByText('Escolha a função na equipe.')).toBeVisible();
  await expect(name).toBeFocused();

  await name.fill('  coord.  patrícia duarte ');
  await focus.selectOption('Mentoria');
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(form.getByText('Já existe alguém com este nome na equipe.')).toBeVisible();
  await name.fill('=Profa. Ana');
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(form.getByText('O nome não pode começar com =, +, @ ou -.')).toBeVisible();

  await name.fill('Profa.   Ana Teste');
  await focus.selectOption('@outra');
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(form.getByText('Escolha a função na equipe.')).toBeVisible();
  await form.getByLabel('Nome da função').fill('Orientação educacional');
  await form.getByRole('checkbox', { name: '2MIN1' }).check();
  await form.getByRole('checkbox', { name: '1MIN1' }).check();
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(panel.getByRole('status')).toContainText('Profa. Ana Teste entrou na equipe.');
  const people = panel.getByRole('list', { name: 'Pessoas da equipe' });
  await expect(people.getByRole('listitem').filter({ hasText: 'Profa. Ana Teste' })).toContainText('Orientação educacional · 1MIN1, 2MIN1');
  await expect(page.getByRole('tab', { name: 'Equipe (6)' })).toBeVisible();
  await expect(name).toHaveValue('');

  // Editar: o formulário traz os dados e mantém a função personalizada.
  await people.getByRole('button', { name: 'Editar Profa. Ana Teste' }).click();
  const edit = panel.getByRole('form', { name: 'Editar pessoa da equipe' });
  await expect(edit.getByLabel(label('Nome como aparece para a equipe'))).toHaveValue('Profa. Ana Teste');
  await expect(edit.getByLabel('Nome da função')).toHaveValue('Orientação educacional');
  await edit.getByRole('checkbox', { name: '2MIN1' }).uncheck();
  await edit.getByRole('button', { name: 'Salvar pessoa' }).click();
  await expect(people.getByRole('listitem').filter({ hasText: 'Profa. Ana Teste' })).toContainText('Orientação educacional · 1MIN1');

  // "Sou eu" identifica quem está cadastrando.
  await people.getByRole('button', { name: 'Sou eu: Profa. Ana Teste' }).click();
  await expect(topbar(page).getByRole('button', { name: 'Você está como Profa. Ana Teste. Trocar pessoa' })).toBeVisible();
  await expect(people.getByRole('button', { name: /^Sou eu/ })).toHaveCount(0);

  // Desativar tira a pessoa das listas, sem apagar registros.
  await people.getByRole('button', { name: 'Desativar Prof. Marcelo Tavares' }).click();
  await expect(panel.getByRole('status')).toContainText('Prof. Marcelo Tavares foi desativado(a)');
  await expect(page.getByRole('tab', { name: 'Equipe (5)' })).toBeVisible();
  await whoChip(page).click();
  await expect(picker(page).getByRole('button', { name: /Prof\. Marcelo Tavares/ })).toHaveCount(0);
  await picker(page).getByRole('button', { name: 'Fechar quem está usando?' }).click();
  await people.getByRole('button', { name: 'Reativar Prof. Marcelo Tavares' }).click();
  await expect(page.getByRole('tab', { name: 'Equipe (6)' })).toBeVisible();

  await page.getByRole('tab', { name: /^Perfis e auditoria/ }).click();
  await expect(page.getByText('EQUIPE_ATUALIZADA').first()).toBeVisible();
});

test('guia rápido e ajuda de cada tela levam ao lugar certo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Guia rápido/ }).click();
  const guide = page.getByRole('dialog', { name: 'Guia rápido' });
  await expect(guide.getByRole('heading', { name: 'Tarefas comuns' })).toBeVisible();
  await expect(guide.getByRole('heading', { name: 'Fechar o conselho de classe' })).toBeVisible();
  await guide.getByRole('button', { name: 'Ir para Conselho' }).click();
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: /^Conselho da turma/ })).toBeVisible();

  await page.getByText('Como usar esta tela').click();
  await expect(page.getByText('Escolha a turma do conselho.')).toBeVisible();

  await page.getByRole('button', { name: /^Guia rápido/ }).click();
  await guide.getByRole('button', { name: 'Abrir a equipe' }).click();
  await expect(page.getByRole('tab', { name: /^Equipe/ })).toHaveAttribute('aria-selected', 'true');

  // Perfil de eventos não tem guia: só vê restrições alimentares.
  await page.locator('#role-switcher').selectOption('apoio_eventos');
  await expect(page.getByRole('button', { name: /^Guia rápido/ })).toHaveCount(0);
});

test('celular: escolha da pessoa cabe no topo sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await chooseMe(page, 'Prof. Henrique Bastos');
  await expect(page.getByRole('heading', { level: 1, name: 'Seu trabalho hoje' })).toBeVisible();
  await noHorizontalScroll(page, 390);
});

test('base real: equipe fica no cofre e a pessoa é perguntada ao abrir', async ({ page }) => {
  // Sem equipe: o Início convida a cadastrar.
  await importVault(page);
  await expect(picker(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Cadastrar a equipe' }).click();
  const panel = page.getByRole('region', { name: 'Equipe que usa o Mentoria360' });
  const form = panel.getByRole('form', { name: 'Adicionar pessoa à equipe' });
  await form.getByLabel(label('Nome como aparece para a equipe')).fill('Coord. Pessoa Fictícia');
  await form.getByLabel(label('Função')).selectOption('Coordenação geral');
  await form.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await expect(panel.getByRole('status')).toContainText('Salve as alterações no topo para guardar no cofre.');
  await panel.getByRole('button', { name: 'Sou eu: Coord. Pessoa Fictícia' }).click();
  await saveVault(page);

  // Ao reabrir, a equipe continua e a pessoa já está escolhida neste navegador.
  await reloadAndUnlock(page);
  await expect(picker(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Seu trabalho hoje' })).toBeVisible();
  await expect(topbar(page)).toContainText('Coord. Pessoa Fictícia');

  // Outro computador (sem escolha guardada): pergunta ao abrir.
  await page.evaluate(() => localStorage.removeItem('mentoria360:quem-usa:local'));
  await reloadAndUnlock(page);
  await expect(picker(page)).toBeVisible();
  await picker(page).getByRole('button', { name: /^Coord\. Pessoa Fictícia/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Seu trabalho hoje' })).toBeVisible();
});

test('base real: equipe inválida no arquivo é recusada', async ({ page }) => {
  const base = { ...syntheticPrivateBase(), team: [{ id: 'x', name: 'Pessoa', focus: 'Mentoria', classCodes: ['9ZZZ'], active: true }] };
  await page.goto('/');
  await topbar(page).getByRole('button', { name: 'Usar base real' }).click();
  const form = page.getByRole('form', { name: 'Importar base real' });
  await form.getByLabel('Base real (JSON)').setInputFiles({ name: 'b.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'mentoria360-local-v2', dataset: base })) });
  await form.getByLabel('Senha do cofre').fill('senha-longa-apenas-para-teste');
  await form.getByLabel('Confirmar senha').fill('senha-longa-apenas-para-teste');
  await form.getByRole('button', { name: 'Importar e salvar base real' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Pessoa da equipe inválida.' }).first()).toBeVisible();
  await expect(topbar(page).getByRole('button', { name: 'Bloquear base', exact: true })).toHaveCount(0);
});
