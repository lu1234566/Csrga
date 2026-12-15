import { test, expect } from '@playwright/test';

test('caderno mostra fila, troca de ficha, busca e retorno às turmas', async ({page})=>{
  page.setDefaultTimeout(5000);
  await page.goto('/');
  await page.getByRole('button',{name:/Caderno de orientação Próximos passos/}).click();
  await expect(page.getByRole('heading',{name:/Quem precisa de acompanhamento hoje/})).toBeVisible();
  const queue=page.getByRole('region',{name:'Fila de acompanhamento'});
  const cards=queue.locator('.notebook-row');
  await expect(cards.first()).toHaveAttribute('aria-current','true');
  const other=await cards.nth(1).locator('strong').innerText();
  await cards.nth(1).click();
  await expect(page.getByRole('heading',{name:other,exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Linha do tempo'})).toBeVisible();
  await expect(page.getByRole('region',{name:other,exact:true})).not.toContainText('Ocorrência');
  await page.getByRole('button',{name:'Abrir Ficha 360°'}).click();
  await expect(page.getByRole('dialog',{name:/Ficha 360/})).toBeVisible();
  await page.getByRole('button',{name:'Fechar ficha 360 do estudante'}).click();
  await page.getByRole('textbox',{name:'Buscar estudante ou turma na fila'}).fill('zz-sem-resultados');
  await expect(queue).toContainText('Não encontrei');
  await page.getByRole('button',{name:'Ver todas as turmas'}).click();
  await expect(page.getByRole('heading',{name:'Painel de Turmas'})).toBeVisible();
  await page.getByRole('button',{name:'Caderno de orientação',exact:true}).click();
  await expect(page.getByRole('heading',{name:/Quem precisa de acompanhamento hoje/})).toBeVisible();
});

test('caderno móvel não estoura a largura e leva da fila à ficha', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:/Caderno de orientação Próximos passos/}).click();
  const row=page.locator('.notebook-row').nth(1);
  const name=await row.locator('strong').innerText();
  await row.click();
  await expect(page.getByRole('region',{name,exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
