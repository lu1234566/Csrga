import { test, expect } from '@playwright/test';
import { label, nav } from './helpers';

test('estudante: busca na lista, abertos recentemente e navegação anterior/próximo', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await nav(page, 'Estudante').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Abrir a ficha de um estudante' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Abertos recentemente' })).toHaveCount(0);
  await page.getByLabel('Buscar estudante').fill('nina');
  await page.getByRole('button', { name: /Nina Vale/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nina Vale' })).toBeVisible();
  await expect(nav(page, 'Estudante')).toContainText('Nina Vale');

  const fichaNav = page.getByRole('navigation', { name: 'Navegação da ficha' });
  await expect(fichaNav).toContainText('1 de 2');
  await expect(fichaNav.getByRole('button', { name: 'Sem estudante anterior' })).toBeDisabled();
  await fichaNav.getByRole('button', { name: 'Próximo estudante: Theo Ipê' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Theo Ipê' })).toBeVisible();
  await expect(page.getByText('Sinalização do conselho')).toBeVisible();
  await fichaNav.getByRole('button', { name: 'Estudante anterior: Nina Vale' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nina Vale' })).toBeVisible();

  await fichaNav.getByRole('button', { name: 'Voltar à busca' }).click();
  const recent = page.getByRole('region', { name: 'Abertos recentemente' });
  await expect(recent.getByRole('button', { name: /Nina Vale/ })).toBeVisible();
  await expect(recent.getByRole('button', { name: /Theo Ipê/ })).toBeVisible();
  await page.getByLabel('Buscar estudante').fill('sem correspondência');
  await expect(page.getByText(/Nenhum estudante/)).toBeVisible();
});

test('ficha: registrar com validação, filtrar a linha do tempo e marcar resolvido', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await page.getByRole('navigation', { name: 'Etapas do roteiro' }).getByRole('button', { name: '2. Ficha do estudante' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lia Horizonte' })).toBeVisible();
  const timeline = page.getByTestId('student-timeline-list');
  await expect(page.getByRole('tab', { name: /^Linha do tempo \(\d+\)$/ })).toHaveAttribute('aria-selected', 'true');
  await expect(timeline.getByText('Nota reservada fictícia para demonstrar o filtro de acesso.')).toBeVisible();

  // Registro com próximo passo na própria ficha.
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  const form = page.getByRole('region', { name: 'Novo registro na linha do tempo' });
  await form.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(form.getByText('Informe um resumo objetivo com pelo menos 5 caracteres.')).toBeVisible();
  await expect(form.getByLabel('O que foi conversado')).toBeFocused();
  await form.getByLabel('Tipo de registro').selectOption('family_meeting');
  await form.getByLabel('O que foi conversado').fill('Reunião com a família sobre o cronograma do projeto.');
  await form.getByLabel('O que ficou combinado').fill('Enviar o cronograma revisado.');
  await form.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(form).toHaveCount(0);
  await expect(timeline.getByText('Reunião com a família sobre o cronograma do projeto.')).toBeVisible();
  await expect(page.locator('.summary-strip')).toContainText('Hoje');

  await page.getByLabel('Mostrar').selectOption('family_meeting');
  await expect(timeline.locator('li.timeline-item')).toHaveCount(1);
  await page.getByLabel('Mostrar').selectOption('ALL');

  // Resolver o próximo passo vencido.
  const overdue = timeline.locator('li.timeline-item').filter({ hasText: 'Revisar o plano do Projeto Pessoal' });
  await expect(overdue).toContainText(/Venceu/);
  await overdue.getByRole('button', { name: 'Marcar resolvido' }).click();
  await expect(overdue).toContainText('Concluído');

  // Professor não vê a nota restrita (trocar de perfil volta ao início).
  await page.locator('#role-switcher').selectOption('professor');
  await expect(page.getByRole('heading', { level: 1, name: 'O que precisa de atenção hoje' })).toBeVisible();
  await page.getByLabel('Encontrar estudante').fill('lia');
  await page.getByRole('list', { name: 'Resultados de estudantes' }).getByRole('button', { name: /Lia Horizonte/ }).click();
  await expect(timeline.getByText('Tema escolhido: um guia de leitura para a biblioteca.')).toBeVisible();
  await expect(timeline.getByText('Nota reservada fictícia para demonstrar o filtro de acesso.')).toHaveCount(0);
  await expect(page.getByText(/registro\(s\) restrito\(s\) a outro perfil/)).toBeVisible();
});

test('ficha: abas de projetos, apoios, documentos e registros detalhados', async ({ page }) => {
  await page.goto('/?apresentacao=1');
  await page.getByRole('navigation', { name: 'Etapas do roteiro' }).getByRole('button', { name: '2. Ficha do estudante' }).click();
  await page.getByRole('tab', { name: 'Projetos e conselho' }).click();
  await expect(page.getByText('Guia de leitura da biblioteca')).toBeVisible();
  await page.getByLabel('Etapa de Personal Project').selectOption('concluido');
  await expect(page.locator('.summary-strip')).toContainText('Concluído');

  await page.getByRole('tab', { name: /^Apoios e cuidado/ }).click();
  await expect(page.getByRole('heading', { name: 'Apoios acadêmicos' })).toBeVisible();

  await page.getByRole('tab', { name: 'Documentos (1)' }).click();
  await expect(page.getByText('Registro fictício de mentoria')).toBeVisible();

  await page.getByRole('tab', { name: 'Registros detalhados' }).click();
  const records = page.getByRole('region', { name: 'Registros detalhados' });
  await records.getByRole('navigation', { name: 'Tipos de registro' }).getByRole('button', { name: /Mentoria e reuniões/ }).click();
  await records.getByRole('button', { name: '+ Novo registro' }).click();
  const meeting = records.getByRole('form', { name: 'Registro: Mentoria e reuniões' });
  await meeting.getByLabel(label('Título')).fill('Reunião de acompanhamento fictícia');
  await meeting.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(meeting.getByRole('alert')).toContainText('Preencha: Categoria, Data, Participantes, Ata / devolutiva.');
  await meeting.getByLabel('Status').selectOption('Realizada');
  await meeting.getByLabel('Categoria').selectOption('Família');
  await meeting.getByLabel(label('Data')).fill(await page.evaluate(() => new Date().toLocaleDateString('sv-SE')));
  await meeting.getByLabel('Participantes').fill('Família e mentoria');
  await meeting.getByLabel('Ata / devolutiva').fill('Combinado acompanhamento quinzenal.');
  await meeting.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(records.getByText('Reunião de acompanhamento fictícia', { exact: true })).toBeVisible();
  // Reunião realizada conta como último contato com a família.
  await expect(page.locator('.summary-strip')).toContainText('Hoje');

  await page.getByRole('button', { name: 'Relatório PDF' }).click();
  await expect(nav(page, 'Relatórios')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('article', { name: 'Prévia do relatório individual' }).getByRole('heading', { name: 'Lia Horizonte' })).toBeVisible();
});
