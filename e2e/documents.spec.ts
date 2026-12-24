import { expect, type Page, test } from '@playwright/test';

/** Demo documents that match, read from the sample data of this tab. */
async function open(page: Page, filter: string, status: RegExp) {
  await page.goto(`/documents?filter=${filter}`);
  await page.getByRole('row').filter({ hasText: status }).first().getByRole('rowheader').getByRole('link').click();
  await expect(page.getByRole('article')).toBeVisible();
}

test.describe('Factures et documents', () => {
  test.beforeEach(async ({ page }) => {
    // Nothing is sent and nothing is printed for real.
    await page.addInitScript(() => {
      const calls: string[] = [];
      Object.assign(window, { calls });
      window.open = (url) => {
        calls.push(String(url));
        return null;
      };
      window.print = () => {
        calls.push('print');
      };
    });
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
  });
  const calls = (page: Page) => page.evaluate(() => (window as unknown as { calls: string[] }).calls);

  test('filtre, cherche et relance depuis la liste', async ({ page }) => {
    await page.goto('/documents');
    await page.getByRole('button', { name: 'Avoirs' }).click();
    await expect(page).toHaveURL(/filter=credit_notes/);
    await expect(page.getByText(/^Avoir sur FA/).first()).toBeVisible();
    await expect(page.getByRole('cell', { name: /^−/ }).first()).toBeVisible();

    await page.getByRole('button', { name: 'À encaisser' }).click();
    const remind = page.getByRole('button', { name: /^Relancer / }).first();
    await remind.click();
    await expect(page.getByText('Relance envoyée').first()).toBeVisible();
    expect((await calls(page))[0]).toContain('https://wa.me/');

    await page.getByLabel('Chercher un document').fill('zzzz');
    await expect(page.getByText('Aucun résultat. Essayez un autre numéro ou un autre nom.')).toBeVisible();
  });

  test('encaisse une partie, puis le reste, et corrige le mode de paiement', async ({ page }) => {
    await open(page, 'unpaid', /Relancer/);
    const amount = page.getByLabel('Montant reçu');
    const owed = Number((await amount.inputValue()).replace(/\D/g, ''));
    await amount.fill(String(owed + 1));
    await expect(page.getByRole('alert')).toContainText('Écrivez ce montant ou moins');
    await expect(page.getByRole('button', { name: 'Encaisser' })).toBeDisabled();

    await amount.fill('500');
    await page.getByRole('button', { name: /^Encaisser 500/ }).click();
    await expect(page.getByText(/500\sFCFA reçus, Espèces/).last()).toBeVisible();
    await expect(amount).toHaveValue(new RegExp(`^${String(owed - 500).replace(/\B(?=(\d{3})+$)/g, '\\s')}$`));

    await page.getByRole('button', { name: /^Encaisser/ }).click();
    await expect(page.getByText('Tout est payé')).toBeVisible();
    await expect(page.getByLabel('Montant reçu')).toHaveCount(0);

    await page.getByRole('button', { name: /Changer le mode de paiement de 500/ }).click();
    await page.getByRole('button', { name: 'Wave' }).click();
    await expect(page.getByText(/500\sFCFA reçus, Wave/)).toBeVisible();
  });

  test('annule une facture par un avoir', async ({ page }) => {
    await open(page, 'paid', /Payée/);
    await page.getByRole('button', { name: 'Faire un avoir' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByText(/Rendez .* au client/)).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Créer l’avoir' })).toBeDisabled();
    await drawer.getByLabel('Motif').fill('Produits rendus');
    await drawer.getByRole('button', { name: 'Créer l’avoir' }).click();
    await expect(page.getByRole('heading', { name: /^Avoir AV/ })).toBeVisible();
    await expect(page.getByRole('article').getByText('Produits rendus')).toBeVisible();

    await page.getByRole('link', { name: /à partir de la facture/ }).click();
    await expect(page.getByText('Annulée', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Faire un avoir' })).toHaveCount(0);
  });

  test('envoie, enregistre et imprime seulement le reçu', async ({ page }) => {
    await open(page, 'quotes', /Envoyé/);
    await expect(page.getByRole('link', { name: 'Facturer', exact: true })).toHaveAttribute('href', /type=invoice&source=/);
    await expect(page.getByRole('link', { name: 'Copier' })).toHaveAttribute('href', /copy=/);

    const sent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Envoyer sur WhatsApp' }).click();
    expect((await sent).suggestedFilename()).toMatch(/\.pdf$/);
    await page.getByRole('button', { name: 'Imprimer ou PDF' }).click();
    await page.getByRole('menuitem', { name: 'Imprimer' }).click();
    expect((await calls(page)).at(-1)).toBe('print');

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.receipt')).toBeVisible();
    await expect(page.getByRole('article')).toBeHidden();
  });

  test('tient sur un téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const tooWide = () => page.locator('main').evaluate((main) => main.scrollWidth - main.clientWidth);
    await page.goto('/documents');
    await expect(page.getByRole('table')).toBeVisible();
    expect(await tooWide()).toBe(0);
    await open(page, 'deliveries', /À facturer/);
    expect(await tooWide()).toBe(0);
    // Goods travel without their prices.
    await expect(page.getByRole('columnheader', { name: 'Prix' })).toHaveCount(0);
  });
});
