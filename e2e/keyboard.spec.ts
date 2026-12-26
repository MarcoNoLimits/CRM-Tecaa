import { expect, test, type Page } from '@playwright/test';

/** What the demo keeps in the browser. */
const demo = (page: Page) =>
  page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((name) => name.startsWith('crm-demo-data'))!;
    return JSON.parse(sessionStorage.getItem(key)!);
  });
/** A barcode reader types very fast, then presses Enter. */
const scan = async (page: Page, code: string) => {
  await page.keyboard.type(code, { delay: 5 });
  await page.keyboard.press('Enter');
};
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test.describe('Au clavier', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible({ timeout: 20_000 });
  });

  test('un lecteur de codes-barres ajoute à la vente et n’ouvre jamais un formulaire', async ({ page }) => {
    await page.goto('/till');
    const best = button(page, /^Câble USB-C 1 m/);
    const quantity = (name: string) => page.getByLabel(`Quantité de ${name}`);
    await best.click();
    const before = await demo(page);
    for (const [code, name] of [['TON-001', 'Toner noir compatible'], ['CAS-001', 'Casque Bluetooth']]) {
      await best.focus();
      await scan(page, code);
      await expect(quantity(name)).toHaveValue('1');
    }
    await expect(quantity('Câble USB-C 1 m')).toHaveValue('1');

    await page.goto('/products');
    await page.getByRole('link', { name: 'Importer une liste' }).focus();
    await page.keyboard.type('TON-001', { delay: 5 });
    await page.waitForTimeout(400);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const after = await demo(page);
    expect([after.tasks.length, after.contacts.length]).toEqual([before.tasks.length, before.contacts.length]);

    // Alone, the letter still works.
    await page.keyboard.press('t');
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('la vente garde le clavier du début à la fin', async ({ page }) => {
    await page.goto('/till');
    const search = page.getByLabel('Chercher un produit');
    await expect(search).toBeFocused();
    await scan(page, 'TON-001');
    await scan(page, 'CAS-001');
    const quantity = page.getByLabel(/^Quantité de Toner/);
    await quantity.focus();
    await page.keyboard.type('3');
    await page.keyboard.press('Enter');
    await expect(quantity).toHaveValue('3');
    await expect(quantity).toBeFocused();
    await page.keyboard.type('0');
    await page.keyboard.press('Enter');
    // The offer to put the line back takes its place.
    await expect(button(page, 'Remettre')).toBeFocused();
    await button(page, 'Vider la vente').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(search).toBeFocused();

    await scan(page, 'TON-001');
    await button(page, /^Encaisser/).focus();
    await page.keyboard.press('Enter');
    await button(page, 'Changer le mode de paiement').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Espèces')).toBeFocused();
    await button(page, 'Wave').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Changer le mode de paiement')).toBeFocused();
    await button(page, 'Nouvelle vente').focus();
    await page.keyboard.press('Enter');
    await expect(search).toBeFocused();
  });

  test('un paiement en partie met le clavier sur ce qui reste à payer', async ({ page }) => {
    const { documents, payments } = await demo(page);
    const unpaid = documents.find(
      (doc: { id: string; type: string; status: string; customer_name: string | null }) =>
        doc.type === 'invoice' && doc.status === 'issued' && doc.customer_name && !payments.some((p: { document_id: string }) => p.document_id === doc.id),
    );
    await page.goto(`/documents/${unpaid.id}`);
    await page.getByLabel('Montant reçu').focus();
    await page.keyboard.type('500');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/déjà payés sur/)).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.activeElement?.previousElementSibling?.textContent)).toBe('Reste à payer');
  });

  test('retirer une ligne passe à la suivante, puis à l’ajout d’un produit', async ({ page }) => {
    await page.goto('/documents/new?type=quote');
    const add = page.getByRole('combobox', { name: 'Ajouter un produit' });
    for (const name of ['cle usb 64', 'souris usb']) {
      await add.fill(name);
      await add.press('Enter');
    }
    await button(page, /^Retirer Clé/).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: /^Souris/ }).getByLabel('Quantité')).toBeFocused();
    await button(page, /^Retirer Souris/).focus();
    await page.keyboard.press('Enter');
    await expect(add).toBeFocused();
  });

  test('l’onglet dit la page, et une nouvelle page reçoit le clavier', async ({ page }) => {
    await expect(page).toHaveTitle('Aujourd’hui · CRM Tecaa');
    await page.goto('/products');
    await expect(page).toHaveTitle('Produits · CRM Tecaa');
    await page.getByRole('link', { name: /^Casque/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveTitle('Casque Bluetooth · CRM Tecaa');
    await expect(page.locator('#content')).toBeFocused();
  });

  test('fermer le scanner rend le clavier au bouton', async ({ page }) => {
    await page.goto('/till');
    await button(page, 'Scanner').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button(page, 'Scanner')).toBeFocused();
  });
});
