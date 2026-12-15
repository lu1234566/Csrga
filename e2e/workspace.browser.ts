import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const mainNav = (page: Page, title: string) => page.getByRole('navigation', {name:'Navegação principal'}).getByRole('button',{name:new RegExp(title)});
const moduleNav = (page: Page, title: string) => page.getByRole('navigation', {name:'Módulos V2'}).getByRole('button',{name:title});
const form = (page: Page) => page.locator('form').filter({has:page.getByRole('button',{name:'Salvar',exact:true})});
const chooseStudent = async (page:Page) => { await form(page).getByRole('combobox',{name:'Estudante',exact:true}).selectOption({index:1}); };
const openWorkspace = async (page:Page) => {
  await page.goto('/');
  await mainNav(page,'Gestão V2').click();
  await expect(page.getByRole('heading',{name:/Gestão pedagógica/})).toBeVisible();
};

test('coordenação navega, edita e filtra registros; bloqueia matrícula duplicada; CSV neutraliza fórmulas', async ({page}) => {
  await openWorkspace(page);
  await moduleNav(page,'Matrículas e histórico').click();
  // The seed already represents a 2026 enrollment; use a future synthetic enrollment.
  const year = String(Number(await page.getByRole('combobox',{name:'Ano',exact:true}).inputValue())+1);
  await page.getByRole('combobox',{name:'Ano',exact:true}).selectOption(year);
  const newEnrollment = async (title:string) => {
    await page.getByRole('button',{name:'+ Novo registro'}).click();
    await chooseStudent(page);
    await form(page).getByLabel('Título').fill(title);
    await form(page).getByRole('combobox',{name:'Turma',exact:true}).selectOption('SEM_TURMA');
    await form(page).getByRole('button',{name:'Salvar',exact:true}).click();
  };
  await newEnrollment('=2+2');
  await expect(page.getByText('=2+2',{exact:true})).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Exportar resumo CSV/}).click()]);
  const csv = await readFile((await download.path())!,'utf-8');
  expect(csv).toContain("'=2+2");
  await page.getByRole('button',{name:'Editar',exact:true}).click();
  await form(page).getByLabel('Título').fill('Matrícula de teste revisada');
  await form(page).getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByText('Matrícula de teste revisada',{exact:true})).toBeVisible();
  await page.getByLabel('Buscar',{exact:true}).fill('resultado impossível');
  await expect(page.getByText('Matrícula de teste revisada',{exact:true})).toHaveCount(0);
  await page.getByLabel('Buscar',{exact:true}).clear();
  await newEnrollment('Duplicada');
  await expect(page.getByRole('alert')).toContainText('Já existe matrícula');
});

test('mentor abre apoio sem sessões e acessa os painéis sem governança', async ({page}) => {
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('mentor');
  await expect(mainNav(page,'Governança')).toHaveCount(0);
  await mainNav(page,'Central de Projetos').click();
  await expect(mainNav(page,'Central de Projetos')).toHaveAttribute('aria-current','page');
  await mainNav(page,'Radar').click();
  await expect(mainNav(page,'Radar')).toHaveAttribute('aria-current','page');
  await mainNav(page,'Gestão V2').click();
  await moduleNav(page,'Indicações de apoio').click();
  await page.getByRole('button',{name:'+ Novo registro'}).click();
  await chooseStudent(page);
  await form(page).getByLabel('Título').fill('Apoio sintético');
  await form(page).getByLabel('Disciplina',{exact:true}).fill('Inglês');
  await form(page).getByLabel('Responsável',{exact:true}).fill('Pessoa fictícia');
  await form(page).getByLabel('Motivo',{exact:true}).fill('Teste sem sessões');
  await form(page).getByRole('combobox',{name:'Família comunicada?'}).selectOption('Não informado');
  await form(page).getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByText('Frequência: Sem sessões',{exact:true})).toBeVisible();
});

test('professor não ganha PEI por troca de papel; eventos tem somente a listagem restrita', async({page})=>{
  await page.goto('/');
  await page.locator('#role-switcher').selectOption('professor');
  await expect(mainNav(page,'Governança')).toHaveCount(0);
  await mainNav(page,'Gestão V2').click();
  await expect(moduleNav(page,'Planos individualizados (restrito)')).toHaveCount(0);
  await expect(moduleNav(page,'College Counseling')).toHaveCount(0);
  await expect(moduleNav(page,'Conselho de Classe')).toBeVisible();
  await page.locator('#role-switcher').selectOption('apoio_eventos');
  await expect(mainNav(page,'Gestão V2')).toHaveCount(0);
  await expect(mainNav(page,'Central de Projetos')).toHaveCount(0);
  await expect(mainNav(page,'Estudantes')).toHaveAttribute('aria-current','page');
  await expect(page.getByRole('heading',{name:/restrições alimentares/i})).toBeVisible();
});

test('College overview: mentor edits SAT once, adds university targets and sees gap on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  // Switch role using desktop layout, then validate the mobile overview.
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#role-switcher').selectOption('mentor');
  await mainNav(page,'Gestão V2').click();
  await moduleNav(page,'College Counseling').click();
  const overview=page.getByRole('region',{name:'Overview College Counseling'});
  await expect(overview).toBeVisible();
  const student=overview.locator('article').first();
  await student.getByRole('button',{name:/Editar SAT de/}).click();
  await student.getByLabel('SAT obtido').fill('1300');
  await student.getByRole('button',{name:'Salvar SAT'}).click();
  await student.getByRole('button',{name:'Adicionar universidade'}).click();
  await form(page).getByLabel('Título').fill('Candidatura fictícia');
  await form(page).getByLabel('Universidade',{exact:true}).fill('Universidade Exemplo');
  await form(page).getByLabel('País',{exact:true}).fill('País fictício');
  await form(page).getByLabel('Curso',{exact:true}).fill('Engenharia');
  await form(page).getByLabel(/SAT ideal/).fill('1450');
  await form(page).getByRole('button',{name:'Salvar',exact:true}).click();
  await page.getByRole('button',{name:'Overview',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await expect(student).toContainText('Universidade Exemplo');
  await expect(student).toContainText('Faltam 150 pontos');
  await student.getByRole('button',{name:/Editar SAT de/}).click();
  await student.getByLabel('SAT obtido').fill('1500');
  await student.getByRole('button',{name:'Salvar SAT'}).click();
  await expect(student).toContainText('Meta atingida');
  await expect(student.getByRole('button',{name:'Editar universidade'})).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth',390);
});
