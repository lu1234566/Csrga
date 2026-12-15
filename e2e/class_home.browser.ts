import { test, expect } from '@playwright/test';

test('início compacto, seleção da turma, navegação e relatórios separados',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Qual turma vamos acompanhar?'})).toBeVisible();
  await expect(page.getByRole('region',{name:'Caderno de orientação'})).toHaveCount(0);
  await page.getByRole('button',{name:/^2MIN1 \d+ estudantes/}).click();
  await expect(page.getByRole('heading',{name:'Painel de Turmas'})).toBeVisible();
  await expect(page.locator('.class-context select')).toHaveValue('2MIN1');
  await expect(page.getByRole('region',{name:'Indicadores pedagógicos'})).toHaveCount(0);
  await page.getByRole('button',{name:'Ver indicadores pedagógicos'}).click();
  await expect(page.getByRole('region',{name:'Indicadores pedagógicos'})).toBeVisible();
  const nav=page.getByRole('navigation',{name:'Navegação principal'});
  await nav.getByRole('button',{name:/Radar pedagógico/}).click();
  await expect(page.locator('.class-context select')).toHaveValue('2MIN1');
  await expect(page.getByRole('button',{name:'Baixar PDF individual'})).toHaveCount(0);
  await page.getByRole('button',{name:'Abrir relatórios'}).click();
  await expect(page.getByRole('button',{name:'Baixar PDF individual'})).toHaveCount(0);
  await page.locator('#report-student-select').selectOption({index:1});
  await expect(page.getByRole('button',{name:'Baixar PDF individual'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Encaminhamentos Vencidos'})).toHaveCount(0);
  expect((await page.locator('#report-student-select option:not([value=""])').allTextContents()).every(s=>s.includes('2MIN1'))).toBe(true);
  await page.getByRole('button',{name:'Resumo para Conselho de Classe'}).click();
  await expect(page.locator('#report-class-select')).toHaveValue('2MIN1');
});

test('home mobile e busca de estudante sem expor a ficha antes da seleção',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const query=page.getByRole('textbox',{name:'Encontrar estudante'});
  await query.fill('2MIN1');
  const result=page.getByRole('list',{name:'Resultados de estudantes'}).getByRole('button').first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page.getByRole('dialog',{name:/Ficha 360/})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('relatório em lote entra direto na exportação da turma selecionada',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:/^2MIN1 \d+ estudantes/}).click();
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:/Relatórios/}).click();
  await page.getByRole('button',{name:'PDFs por turma (ZIP)'}).click();
  await expect(page.getByRole('combobox',{name:'Turma para exportação'})).toHaveValue('2MIN1');
  expect(await page.getByRole('combobox',{name:'Turma para exportação'}).locator('option').count()).toBe(1);
  await expect(page.getByRole('button',{name:'Baixar PDF individual'})).toHaveCount(0);
  await expect(page.getByRole('article',{name:'Prévia do relatório individual'})).toHaveCount(0);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Baixar pasta (ZIP)'}).click();
  const file=await pending;
  expect(file.suggestedFilename()).toMatch(/^mentoria360-interno-.*\.zip$/);
  const {readFile}=await import('node:fs/promises');
  const {unzipSync}=await import('fflate');
  const entries=Object.keys(unzipSync(await readFile((await file.path())!)));
  expect(entries.length).toBeGreaterThan(0);
  expect(entries.every(name=>name.startsWith('Mentoria360/2min1/'))).toBe(true);
});
