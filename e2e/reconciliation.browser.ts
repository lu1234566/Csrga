import { test, expect } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';

test('resumo de conferência não expõe dados individuais e observação manual não vira permissão',async({page})=>{
 await page.goto('/?apresentacao=1');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:/Governança/}).click();
 const center=page.getByRole('region',{name:'Conferência das planilhas'});
 const summary=page.getByRole('article',{name:'Resumo sem dados individuais'});
 await expect(summary).toContainText('Exemplo fictício');
 await expect(summary).not.toContainText('Lia Horizonte');
 await expect(summary).not.toContainText('docs.google.com');
 await page.emulateMedia({media:'print'});
 await expect(summary).toBeVisible();
 await expect(page.getByRole('button',{name:'Imprimir resumo sem nomes'})).toBeHidden();
 await page.emulateMedia({media:'screen'});
 await center.getByRole('button',{name:'Revisar pendências'}).click();
 await expect(center.getByText('O rótulo do vínculo menciona outro estudante.',{exact:true})).toBeVisible();
 await center.getByRole('button',{name:'Acesso aos links'}).click();
 await expect(center.getByRole('link',{name:/abrir referência/i})).toHaveCount(0);
 await center.getByRole('combobox',{name:'Resultado de Lia Horizonte',exact:true}).selectOption('opens');
 await center.getByRole('combobox',{name:'Resultado de acesso',exact:true}).selectOption('unreviewed');
 await expect(center.getByText('Theo Ipê · 2MIN1',{exact:true})).toBeVisible();
 await expect(center.getByRole('combobox',{name:'Resultado de Lia Horizonte',exact:true})).toHaveCount(0);
 await center.getByRole('button',{name:'Resumo da importação'}).click();
 await expect(summary.getByText('Abriu para a conta testada:',{exact:false})).toContainText('1');
 await expect(summary).not.toContainText('Lia Horizonte');
});

test('o registro manual fica no cofre depois de salvar, recarregar e desbloquear',async({page})=>{
 const base=syntheticPrivateBase();const s=base.students[0];
 base.legacyLinks.push({id:'doc-teste',studentId:s.id,classCode:s.classCode,title:'Só para simulação',
   category:'Conversa com Mentor',googleDocUrl:'https://docs.google.com/document/d/FICTICIO_TESTE/edit?token=remover',migratedAt:'2026-04-01'});
 await page.goto('/');
 await page.getByText('Opções do cofre local',{exact:true}).click();
 await page.getByLabel('Base real (JSON)').setInputFiles({name:'teste.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({format:'mentoria360-local-v2',dataset:base}))});
 await page.getByLabel('Senha do cofre').fill('senha-teste-apenas-local');
 await page.getByLabel('Confirmar senha').fill('senha-teste-apenas-local');
 await page.getByRole('button',{name:'Importar e salvar base real'}).click();
 await expect(page.getByRole('button',{name:'Bloquear base'})).toBeVisible();
 const go=page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:/Governança/});
 await go.click();await page.getByRole('button',{name:'Acesso aos links',exact:true}).click();
 await expect(page.getByRole('link',{name:'Abrir referência no Google Docs'})).toHaveAttribute('href','https://docs.google.com/document/d/FICTICIO_TESTE/edit');
 await page.getByRole('combobox',{name:'Resultado de Pessoa Fictícia',exact:true}).selectOption('denied');
 await expect(page.getByText('Alterações não salvas',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Salvar alterações'}).click();
 await expect(page.getByText('Alterações não salvas',{exact:true})).toHaveCount(0);
 await page.reload();
 await page.getByText('Desbloquear cofre local',{exact:true}).click();
 await page.getByLabel('Senha do cofre').fill('senha-teste-apenas-local');
 await page.getByRole('button',{name:'Desbloquear base real'}).click();
 await expect(page.getByRole('button',{name:'Bloquear base'})).toBeVisible();
 await go.click();await page.getByRole('button',{name:'Acesso aos links',exact:true}).click();
 await expect(page.getByRole('combobox',{name:'Resultado de Pessoa Fictícia',exact:true})).toHaveValue('denied');
});
