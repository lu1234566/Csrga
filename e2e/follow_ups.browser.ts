import { test, expect } from '@playwright/test';

test('meu acompanhamento filtra responsável e prazo, encontra nomes sem acento e abre a Ficha 360',async({page})=>{
 await page.goto('/?apresentacao=1');
 await page.getByRole('button',{name:'Meu acompanhamento',exact:true}).click();
 const list=page.getByRole('region',{name:'Meu acompanhamento',exact:true});
 await expect(list.getByRole('status')).toHaveText('3 encaminhamentos');
 await expect(list.getByText('Nota reservada fictícia',{exact:false})).toHaveCount(0);
 await list.getByLabel('Responsável pelo encaminhamento').selectOption({label:'Prof. Alex Vale'});
 await expect(list.getByRole('status')).toHaveText('2 encaminhamentos');
 await list.getByRole('button',{name:/^Vencidos/}).click();
 await expect(list.getByRole('status')).toHaveText('1 encaminhamento');
 await expect(list.getByRole('button',{name:'Abrir Ficha 360° de Lia Horizonte'})).toBeVisible();
 await list.getByRole('button',{name:/^Próximos 7 dias/}).click();
 await list.getByRole('button',{name:'Abrir Ficha 360° de Nina Vale'}).click();
 const drawer=page.getByRole('dialog',{name:'Ficha 360 de Nina Vale'});
 await expect(drawer).toBeVisible();
 await drawer.getByRole('button',{name:'Fechar ficha 360 do estudante'}).click();
 await list.getByLabel('Responsável pelo encaminhamento').selectOption('@unassigned');
 await list.getByRole('button',{name:/^Todos os prazos/}).click();
 await list.getByLabel('Buscar estudante ou turma').fill('theo ipe');
 await expect(list.getByRole('status')).toHaveText('1 encaminhamento');
 await expect(list.getByText('Sem responsável atribuído',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Caderno por estudante'}).click();
 await expect(page.getByRole('heading',{name:/Quem precisa/})).toBeVisible();
});

test('meu acompanhamento cabe no celular e não abre para perfil de eventos',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/?apresentacao=1');
 await page.getByRole('button',{name:'Meu acompanhamento',exact:true}).click();
 await expect(page.getByRole('region',{name:'Meu acompanhamento',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await page.getByRole('button',{name:'Abrir menu lateral'}).click();
 await page.getByRole('dialog',{name:'Menu de navegação'}).getByLabel(/Simulação de perfil/).selectOption('apoio_eventos');
 await page.getByRole('button',{name:'Fechar menu lateral'}).click();
 await expect(page.getByRole('button',{name:'Meu acompanhamento',exact:true})).toHaveCount(0);
});
