import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const plain = (text: string) => text.replace(/\s+/g, ' ');

async function openFirst(page: Page, filter: string) {
  await page.goto(`/documents?filter=${filter}`);
  await page.locator('main a[href^="/documents/"]:not([href*="/new"])').first().click();
  await expect(page).toHaveURL(/\/documents\/(?!new)[^/?]+$/);
  await expect(page.locator('.receipt')).toHaveCount(1);
}

test.describe('Papier', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('imprime une facture sur un rouleau de 58 ou 80 mm', async ({ page }) => {
    await openFirst(page, 'unpaid');
    const title = plain(await page.getByRole('heading', { level: 1 }).innerText());
    await page.emulateMedia({ media: 'print' });
    // What is left of the paper between 4 mm margins.
    for (const width of [189, 272]) {
      await page.setViewportSize({ width, height: 800 });
      const receipt = page.locator('.receipt');
      await expect(receipt).toBeVisible();
      const text = plain(await receipt.innerText());
      expect(text).toContain(title);
      expect(text).toContain('Reste à payer');
      expect(text).toMatch(/dont TVA \(18 %\)/);
      expect(await receipt.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await expect(page.getByRole('button').first()).toBeHidden();
    }
  });

  test('un bon de livraison ne dit rien des prix', async ({ page }) => {
    await openFirst(page, 'deliveries');
    await page.emulateMedia({ media: 'print' });
    const text = await page.locator('.receipt').innerText();
    expect(text).toContain('Reçu par (nom et signature)');
    expect(text).not.toMatch(/FCFA|TVA|Total/);
  });

  test('télécharge le PDF en A4', async ({ page }) => {
    await openFirst(page, 'unpaid');
    await page.getByRole('button', { name: 'Imprimer ou PDF' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /PDF/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^Facture-FA-\d{4}-\d{4}\.pdf$/);
    const pdf = readFileSync(await file.path(), 'latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf).toMatch(/MediaBox \[0 0 595\.\d+ 841\.\d+\]/);
  });
});
