import { expect, test, type Page } from '@playwright/test';

const card = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Vente en cours' });

/** What the demo keeps in the browser. */
const demo = (page: Page) =>
  page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((name) => name.startsWith('crm-demo-data'))!;
    return JSON.parse(sessionStorage.getItem(key)!);
  });

/** Names in the demo have non-breaking spaces. */
const barcode = async (page: Page, name: string): Promise<string> =>
  (await demo(page)).products.find((p: { name: string }) => p.name.replace(/\s/g, ' ') === name).barcode;

test.describe('Vendre', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) => route.fulfill({ status: 404, json: {} }));
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible({ timeout: 20_000 });
    await page.goto('/till');
    await expect(card(page, 'Riz 25 kg')).toBeVisible({ timeout: 20_000 });
  });

  test('garde le paiement visible sur un petit ordinateur, et dit quand la vente est vide', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 650 });
    const charge = panel(page).getByRole('button', { name: /^Encaisser/ });
    await charge.click();
    await expect(page.getByText('Ajoutez au moins un produit à la vente.')).toBeVisible();
    await expect(page.getByLabel('Chercher un produit')).toBeFocused();
    for (const name of ['Balai', 'Cartable', 'Cahier 96 pages', 'Calculatrice']) await card(page, name).click();
    await page.locator('main').evaluate((main) => main.scrollTo(0, 0));
    await expect(panel(page).getByRole('button', { name: 'À crédit' })).toBeInViewport({ ratio: 1 });
    await expect(charge).toBeInViewport({ ratio: 1 });
  });

  test('encaisse en espèces, rend la monnaie et corrige le mode de paiement', async ({ page }) => {
    await card(page, 'Riz 25 kg').click();
    await card(page, 'Huile 5 L').click();
    await panel(page).getByRole('button', { name: 'Un de plus : Huile 5 L' }).click();
    await expect(card(page, 'Huile 5 L')).toContainText('2 dans la vente');
    await panel(page).getByLabel('Montant reçu').fill('20000');
    await expect(panel(page).getByText('Il manque 7 500 FCFA')).toBeVisible();
    await panel(page).getByLabel('Montant reçu').fill('30000');
    await panel(page).getByRole('button', { name: 'Encaisser 27 500 FCFA' }).click();
    await expect(panel(page).getByText('Payé en espèces')).toBeVisible();
    await expect(panel(page).getByText('Rendre 2 500 FCFA')).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Envoyer le reçu sur WhatsApp' })).toBeVisible();
    // Printing gives the receipt alone.
    await expect(panel(page).getByRole('button', { name: 'Imprimer ou PDF' })).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.receipt')).toBeVisible();
    await expect(page.locator('#root')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });

    await panel(page).getByRole('button', { name: 'Changer le mode de paiement' }).click();
    await panel(page).getByRole('button', { name: 'Wave' }).click();
    await expect(panel(page).getByText('Payé par Wave')).toBeVisible();

    await panel(page).getByRole('button', { name: 'Nouvelle vente' }).click();
    await expect(panel(page).getByText('Touchez un produit pour commencer la vente.')).toBeVisible();
  });

  test('ne vend pas plus que le stock', async ({ page }) => {
    await expect(card(page, 'Ampoule LED 9 W')).toBeDisabled();
    await card(page, 'Lait en poudre 400 g').click();
    const quantity = panel(page).getByLabel('Quantité de Lait en poudre 400 g');
    await quantity.fill('50');
    await quantity.press('Enter');
    await expect(page.getByText(/Il en reste seulement \d+\s:\sLait en poudre/)).toBeVisible();
    const left = await quantity.inputValue();
    expect(Number(left)).toBeLessThan(50);
    await quantity.fill('60');
    await quantity.press('Enter');
    await expect(quantity).toHaveValue(left);
  });

  test('garde la vente quand un code-barres est inconnu', async ({ page }) => {
    await card(page, 'Riz 25 kg').click();
    // A USB reader types the code while the button just pressed still has the focus.
    await page.keyboard.type('6001234567890');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Aucun produit avec le code 6001234567890')).toBeVisible();
    await expect(card(page, 'Riz 25 kg')).toContainText('1 dans la vente');
    await page.getByRole('link', { name: 'Ajouter un produit' }).click();
    await expect(page).toHaveURL(/\/products\/new\?barcode=6001234567890$/);
    await page.goto('/till');
    await expect(panel(page).getByRole('button', { name: 'Encaisser 14 500 FCFA' })).toBeVisible();

    await page.getByLabel('Chercher un produit').fill(await barcode(page, 'Sucre 1 kg'));
    await page.keyboard.press('Enter');
    await expect(panel(page).getByRole('button', { name: 'Encaisser 15 150 FCFA' })).toBeVisible();
  });

  test('demande les numéros de série', async ({ page }) => {
    await card(page, 'Téléphone 4G 64 Go').click();
    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(panel(page).getByText('Écrivez un numéro de série par pièce')).toBeVisible();
    await panel(page).getByLabel('Numéro de série 1 de Téléphone 4G 64 Go').fill('SN-TEST-1');
    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(panel(page).getByText('Payé en espèces')).toBeVisible();
    const { document_items } = await demo(page);
    expect(document_items.some((item: { serials: string[] | null }) => item.serials?.includes('SN-TEST-1'))).toBe(true);
  });

  test('vend à crédit, avec la remise du client, dans la limite de son plafond', async ({ page }) => {
    const { contacts } = await demo(page);
    type Contact = { id: string; first_name: string; last_name: string; credit_limit: number | null; usual_discount: number };
    const customer = (contacts as Contact[]).find((c) => c.credit_limit && c.credit_limit < 245_000 && Number(c.usual_discount) === 5)!;
    const name = `${customer.first_name} ${customer.last_name}`;

    await card(page, 'Ordinateur portable').click();
    await panel(page).getByLabel(/^Numéro de série 1/).fill('PC-TEST-1');
    await panel(page).getByRole('button', { name: 'À crédit' }).click();
    await panel(page).getByRole('button', { name: 'Enregistrer à crédit' }).click();
    await expect(panel(page).getByRole('alert')).toHaveText('Choisissez qui paiera plus tard.');

    await panel(page).getByRole('combobox', { name: 'Client' }).fill(name);
    await page.getByRole('option', { name: new RegExp(name) }).first().click();
    await expect(panel(page).getByLabel('Remise')).toHaveValue('5');
    await panel(page).getByRole('button', { name: 'Enregistrer à crédit' }).click();
    await expect(panel(page).getByRole('alert')).toContainText('dépasse le plafond');
    await expect(panel(page).getByRole('link', { name: 'Ouvrir la fiche du client' })).toHaveAttribute('href', `/contacts/${customer.id}`);

    await panel(page).getByRole('button', { name: 'Un de moins : Ordinateur portable' }).click();
    await card(page, 'Cahier 96 pages').click();
    await expect(panel(page).getByText('285 FCFA')).toBeVisible();
    const before = (await demo(page)).documents.length;
    await panel(page).getByRole('button', { name: 'Orange Money' }).click();
    await panel(page).getByRole('button', { name: 'Encaisser 285 FCFA' }).dblclick();
    await expect(panel(page).getByText('Payé par Orange Money')).toBeVisible();
    expect((await demo(page)).documents.length).toBe(before + 1);
  });

  test('scanne plusieurs produits à la suite sur un téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Scanner' }).click();
    const scanner = page.getByRole('dialog', { name: 'Scanner un code-barres' });
    const type = scanner.getByRole('button', { name: 'Taper le code' });
    const input = scanner.getByLabel('Code-barres');
    // Without a camera the field is there from the start.
    await expect(type.or(input).first()).toBeVisible();
    await page.waitForTimeout(1500);
    if (await type.isVisible()) await type.click();
    for (const name of ['Sucre 1 kg', 'Riz 25 kg', 'Riz 25 kg']) {
      await input.fill(await barcode(page, name));
      await input.press('Enter');
      await expect(scanner.getByText(`${name} ajouté`)).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(scanner).toHaveCount(0);
    await page.getByRole('button', { name: 'Scanner' }).click();
    await scanner.getByRole('button', { name: 'Encaisser 29 650 FCFA' }).click();
    await expect(page.getByRole('heading', { name: '29 650 FCFA' })).toBeInViewport();
    const overflow = await page.evaluate(() => {
      const main = document.querySelector('main')!;
      return main.scrollWidth - main.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
