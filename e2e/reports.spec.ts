import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('Rapports', () => {
  test.beforeEach(async ({ page }) => {
    // The demo, without going through its first screen.
    await page.addInitScript(() => sessionStorage.setItem('crm-demo', '1'));
    await page.goto('/reports');
    await expect(page.getByRole('heading', { name: 'Rapports' })).toBeVisible();
  });

  test('change de période et exporte vers Excel', async ({ page }) => {
    const figures = page.getByRole('region', { name: 'Chiffres clés' });
    await expect(figures).toContainText('FCFA');
    const today = await figures.innerText();
    await page.getByRole('button', { name: 'Ce mois' }).click();
    await expect(figures).not.toHaveText(today, { useInnerText: true });
    await expect(page.getByRole('heading', { name: 'Meilleures ventes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Comment ces ventes ont été payées' })).toBeVisible();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exporter vers Excel' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^Rapport-[\d-]+\.csv$/);
    const text = readFileSync(await file.path(), 'utf8');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toContain('Produit;Référence;Quantité;Vendu (FCFA);Bénéfice (FCFA)\r\n');
  });

  test('clôture la journée, puis corrige le compte', async ({ page }) => {
    const panel = page.getByRole('complementary', { name: 'Clôturer la journée' });
    await panel.getByRole('button', { name: 'Clôturer la journée', exact: true }).click();
    await expect(panel.getByRole('alert')).toContainText('Comptez l’argent');

    const expected = Number((await panel.locator('dl', { hasText: 'Vous devriez avoir' }).innerText()).replace(/\D/g, ''));
    await panel.getByLabel('Retiré de la caisse').fill('1000');
    await panel.getByLabel('Vous avez compté').fill(String(expected - 1500));
    await expect(panel.getByRole('status')).toHaveText(/^Il manque 500\sFCFA$/);
    await panel.getByRole('button', { name: 'Clôturer la journée', exact: true }).click();
    await expect(panel.getByRole('heading', { name: 'Journée clôturée' })).toBeFocused();
    await expect(panel.getByRole('status')).toHaveText(/^Il manque 500\sFCFA$/);

    await panel.getByRole('button', { name: 'Recompter' }).click();
    await expect(panel.getByLabel('Retiré de la caisse')).toHaveValue(/^1\s000$/);
    await expect(panel.getByLabel('Vous avez compté')).toHaveValue('');
    // Tabbing into a filled amount replaces it.
    await panel.getByLabel('En caisse ce matin').focus();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    await page.keyboard.type('2000');
    await panel.getByLabel('Vous avez compté').fill(String(expected - 2000));
    await panel.getByRole('button', { name: 'Clôturer la journée', exact: true }).click();
    await expect(panel.getByRole('heading', { name: 'Journée clôturée' })).toBeVisible();
    await expect(panel.getByRole('status')).toHaveText('La caisse est juste');
    await page.reload();
    await expect(panel.getByRole('heading', { name: 'Journée clôturée' })).toBeVisible();
  });
});
