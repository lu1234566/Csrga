import { test, expect } from '@playwright/test';

test('decisão registrada e editada uma vez aparece no Caderno e na pauta, e sai da fila ao concluir',async({page})=>{
 await page.goto('/?apresentacao=1');
 const guide=page.getByRole('navigation',{name:'Etapas do roteiro'});
 await guide.getByRole('button',{name:'4. Conselho'}).click();
 const closing=page.getByRole('region',{name:'Fechamento do conselho'});
 const preview=page.getByRole('region',{name:'Decisões na pauta'});
 await closing.getByRole('button',{name:'Nova decisão'}).click();
 await closing.getByLabel('Estudante da decisão').selectOption('demo-student-3');
 await closing.getByLabel('Trimestre da decisão').selectOption('3');
 await closing.getByLabel('Disciplina (opcional)').fill('Ciências');
 await closing.getByLabel('Decisão do conselho',{exact:true}).fill('Revisar a estratégia do projeto de pesquisa');
 await closing.getByLabel('Próxima ação').fill('Agendar uma devolutiva individual');
 await closing.getByLabel('Responsável pela ação').fill('Equipe de ciências');
 await closing.getByLabel('Prazo da ação').fill('2026-01-19');
 await closing.getByRole('button',{name:'Registrar decisão'}).click();
 await expect(preview).toContainText('Agendar uma devolutiva individual');
 await expect(preview).toContainText('Equipe de ciências');
 await closing.getByRole('button',{name:'Editar decisão'}).click();
 await closing.getByLabel('Responsável pela ação').fill('Supervisão de projetos');
 await closing.getByRole('button',{name:'Salvar edição'}).click();
 await expect(preview).toContainText('Supervisão de projetos');
 await expect(preview.getByText(/Agendar uma devolutiva/)).toHaveCount(1);
 await page.emulateMedia({media:'print'});
 await expect(closing).toBeHidden();
 await expect(preview).toBeVisible();
 await page.emulateMedia({media:'screen'});
 await guide.getByRole('button',{name:'1. Caderno'}).click();
 const notebook=page.getByRole('region',{name:'Caderno de orientação'});
 await notebook.getByRole('button',{name:/Nina Vale.*Agendar uma devolutiva/}).click();
 await expect(notebook.getByText('Responsável: Supervisão de projetos')).toBeVisible();
 await guide.getByRole('button',{name:'4. Conselho'}).click();
 await closing.getByRole('button',{name:'Concluir decisão'}).click();
 await expect(preview).toContainText('Concluída');
 await expect(closing.getByRole('button',{name:'Concluir decisão'})).toHaveCount(0);
 await guide.getByRole('button',{name:'1. Caderno'}).click();
 await expect(notebook.getByRole('button',{name:/Nina Vale.*Agendar uma devolutiva/})).toHaveCount(0);
});

test('cofre guarda decisão aprovada após recarregar e desbloquear',async({page})=>{
 const { syntheticPrivateBase }=await import('../src/lib/syntheticPrivateFixture');
 const base=syntheticPrivateBase();
 const turma=base.students[0].classCode;
 await page.goto('/');
 await page.getByText('Opções do cofre local',{exact:true}).click();
 await page.getByLabel('Base real (JSON)').setInputFiles({
   name:'sintetico.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({format:'mentoria360-local-v2',dataset:base})),
 });
 await page.getByLabel('Senha do cofre').fill('senha-longa-apenas-para-teste');
 await page.getByLabel('Confirmar senha').fill('senha-longa-apenas-para-teste');
 await page.getByRole('button',{name:'Importar e salvar base real'}).click();
 await expect(page.getByRole('button',{name:'Bloquear base'})).toBeVisible();
 const radar=page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:/Relatórios/});
 await radar.click();
 await page.getByRole('button',{name:'Resumo para Conselho de Classe'}).click();
 await page.getByLabel('Selecionar turma para Conselho de Classe').selectOption(turma);
 const closing=page.getByRole('region',{name:'Fechamento do conselho'});
 await closing.getByRole('button',{name:'Nova decisão'}).click();
 await closing.getByLabel('Trimestre da decisão').selectOption('3');
 await closing.getByLabel('Decisão do conselho',{exact:true}).fill('Manter acompanhamento de leitura');
 await closing.getByLabel('Próxima ação').fill('Confirmar devolutiva com a mentoria');
 await closing.getByLabel('Responsável pela ação').fill('Mentoria fictícia');
 await closing.getByRole('button',{name:'Registrar decisão'}).click();
 await expect(page.getByText('Alterações não salvas',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Salvar alterações'}).click();
 await expect(page.getByText('Alterações não salvas',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Salvar alterações'})).toBeDisabled();
 await page.reload();
 await page.getByText('Desbloquear cofre local',{exact:true}).click();
 await page.getByLabel('Senha do cofre').fill('senha-longa-apenas-para-teste');
 await page.getByRole('button',{name:'Desbloquear base real'}).click();
 await expect(page.getByRole('button',{name:'Bloquear base'})).toBeVisible();
 await radar.click();
 await page.getByRole('button',{name:'Resumo para Conselho de Classe'}).click();
 await page.getByLabel('Selecionar turma para Conselho de Classe').selectOption(turma);
 await expect(page.getByRole('region',{name:'Decisões na pauta'})).toContainText('Confirmar devolutiva com a mentoria');
});
