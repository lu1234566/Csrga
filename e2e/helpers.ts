import { expect, type Page } from '@playwright/test';
import { syntheticPrivateBase } from '../src/lib/syntheticPrivateFixture';
import type { HubDataset } from '../src/types/pedagogical';

export const PASSWORD = 'senha-longa-apenas-para-teste';

/** Botão do menu lateral (desktop). */
export const nav = (page: Page, name: string | RegExp) =>
  page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: typeof name === 'string' ? new RegExp('^' + name) : name });

/** Rótulo exato, aceitando o asterisco visual de campo obrigatório. */
export const label = (text: string) => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '( \\*)?$');

export const topbar = (page: Page) => page.locator('header.topbar');

export const presentationStep = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Etapas do roteiro' }).getByRole('button', { name });

export const vaultFile = (dataset: HubDataset = syntheticPrivateBase()) => ({
  name: 'sintetico.json', mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ format: 'mentoria360-local-v2', dataset })),
});

/** Importa uma base sintética no cofre local a partir da tela inicial. */
export async function importVault(page: Page, dataset: HubDataset = syntheticPrivateBase(), password = PASSWORD) {
  await page.goto('/');
  await topbar(page).getByRole('button', { name: 'Usar base real' }).click();
  const form = page.getByRole('form', { name: 'Importar base real' });
  await form.getByLabel('Base real (JSON)').setInputFiles(vaultFile(dataset));
  await form.getByLabel('Senha do cofre').fill(password);
  await form.getByLabel('Confirmar senha').fill(password);
  await form.getByRole('button', { name: 'Importar e salvar base real' }).click();
  await expect(topbar(page).getByRole('button', { name: 'Bloquear base', exact: true })).toBeVisible();
}

/** Recarrega a página e desbloqueia o cofre já existente. */
export async function reloadAndUnlock(page: Page, password = PASSWORD) {
  await page.reload();
  await topbar(page).getByRole('button', { name: 'Desbloquear base real' }).click();
  const form = page.getByRole('form', { name: 'Desbloquear base real' });
  await form.getByLabel('Senha do cofre').fill(password);
  await form.getByRole('button', { name: 'Desbloquear base real' }).click();
  await expect(topbar(page).getByRole('button', { name: 'Bloquear base', exact: true })).toBeVisible();
}

export async function saveVault(page: Page) {
  await expect(topbar(page).getByText('Alterações não salvas', { exact: true })).toBeVisible();
  await topbar(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(topbar(page).getByText('Alterações não salvas', { exact: true })).toHaveCount(0);
  await expect(topbar(page).getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
}

export async function noHorizontalScroll(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
}
