import { expect, test, type Page } from '@playwright/test';

const search = (page: Page) => page.getByRole('combobox', { name: 'Chercher un produit' });
/** Types a name and adds what is found with Enter. */
const add = async (page: Page, name: string) => {
  await search(page).fill(name);
  await expect(page.getByRole('option', { name: new RegExp(`^${name}`) }).first()).toBeVisible();
  await search(page).press('Enter');
  await expect(quantity(page, name)).toBeVisible();
};
const quantity = (page: Page, name: string) => page.getByLabel(`Quantité de ${name}`);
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
    await expect(search(page)).toBeVisible({ timeout: 20_000 });
  });

  test('trouve un produit malgré les fautes, par un autre mot ou par son type', async ({ page }) => {
    for (const [typed, found] of [
      ['telefone', 'Téléphone 4G 64 Go'],
      ['laptop', 'PC portable 14 pouces'],
      ['chargeru', 'Chargeur USB-C 25 W'],
      ['64go telephone', 'Téléphone 4G 64 Go'],
    ]) {
      await search(page).fill(typed);
      await expect(page.getByRole('option', { name: new RegExp(`^${found}`) }).first(), typed).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await search(page).fill('');
    await page.getByRole('button', { name: 'Réseau', exact: true }).click();
    await page.getByRole('option').first().click();
    await expect(page.getByLabel(/^Quantité de/)).toHaveCount(1);
  });

  test('garde le paiement visible sur un petit ordinateur, et dit quand la vente est vide', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 650 });
    await panel(page).getByRole('button', { name: 'Ajoutez un produit' }).click();
    await expect(page.getByText('Ajoutez au moins un produit à la vente.')).toBeVisible();
    await expect(search(page)).toBeFocused();
    for (const name of ['Souris USB', 'Casque Bluetooth', 'Câble HDMI 2 m', 'Coque de téléphone']) await add(page, name);
    await page.locator('main').evaluate((main) => main.scrollTo(0, 0));
    await expect(panel(page).getByRole('button', { name: /^Encaisser/ })).toBeInViewport({ ratio: 1 });
  });

  test('encaisse en espèces, rend la monnaie et corrige le mode de paiement', async ({ page }) => {
    await add(page, 'Clé USB 64 Go');
    await add(page, 'Souris sans fil');
    await page.getByRole('button', { name: 'Un de plus : Souris sans fil' }).click();
    await panel(page).getByRole('button', { name: '20 000', exact: true }).click();
    await expect(panel(page).getByText('Monnaie à rendre')).toBeVisible();
    await expect(panel(page)).toContainText(/4\s000/);
    await panel(page).getByRole('button', { name: 'Encaisser 16 000 FCFA' }).click();
    await expect(panel(page).getByText('Vente enregistrée')).toBeVisible();
    await expect(panel(page).getByText('Monnaie à rendre')).toBeVisible();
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
    await expect(page.getByText(/^La vente est vide/)).toBeVisible();
  });

  test('ne vend pas plus que le stock', async ({ page }) => {
    await search(page).fill('Carte mémoire 64 Go');
    await expect(page.getByRole('option', { name: /Épuisé/ })).toBeVisible();
    await add(page, 'Toner noir compatible');
    const count = quantity(page, 'Toner noir compatible');
    await count.fill('50');
    await count.press('Enter');
    await expect(page.getByText(/Il en reste seulement \d+\s:\sToner noir/)).toBeVisible();
    const left = await count.inputValue();
    expect(Number(left)).toBeLessThan(50);
    await count.fill('60');
    await count.press('Enter');
    await expect(count).toHaveValue(left);
  });

  test('garde la vente quand un code-barres est inconnu', async ({ page }) => {
    await add(page, 'Clé USB 64 Go');
    // A USB reader types the code while the button just pressed still has the focus.
    await page.getByRole('button', { name: 'Un de plus : Clé USB 64 Go' }).click();
    await page.keyboard.type('6001234567890');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Aucun produit avec le code 6001234567890')).toBeVisible();
    await expect(quantity(page, 'Clé USB 64 Go')).toHaveValue('2');
    await page.getByRole('link', { name: 'Ajouter un produit' }).click();
    await expect(page).toHaveURL(/\/products\/new\?barcode=6001234567890$/);
    await page.goto('/till');
    await expect(panel(page).getByRole('button', { name: 'Encaisser 12 000 FCFA' })).toBeVisible();

    await search(page).fill(await barcode(page, 'Souris USB'));
    await search(page).press('Enter');
    await expect(panel(page).getByRole('button', { name: 'Encaisser 14 500 FCFA' })).toBeVisible();
  });

  test('donne un seul numéro de série à chaque pièce, sans rien faire choisir', async ({ page }) => {
    type Serial = { serial: string; product_id: string; document_id: string | null };
    const { serials, products } = await demo(page);
    const phone = products.find((p: { name: string }) => p.name.replace(/\s/g, ' ') === 'Téléphone 4G 64 Go');
    const free = (serials as Serial[]).filter((s) => s.product_id === phone.id && !s.document_id).map((s) => s.serial);
    expect(free.length).toBeGreaterThan(1);
    const shown = page.getByText(/^N°\s/);

    // By its name: the next piece in stock.
    await add(page, 'Téléphone 4G 64 Go');
    await expect(shown).toHaveCount(1);
    const first = (await shown.innerText()).replace(/^N°\s/, '');
    expect(free).toContain(first);
    // The box in hand is another one: scanning it puts that piece in the sale instead.
    const scanned = free.find((serial) => serial !== first)!;
    await search(page).fill(scanned);
    await search(page).press('Enter');
    await expect(shown).toHaveText(new RegExp(scanned));
    await expect(quantity(page, 'Téléphone 4G 64 Go')).toHaveValue('1');
    await expect(page.locator('main select, main datalist')).toHaveCount(0);

    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(panel(page).getByText('Payé en espèces')).toBeVisible();
    const sold = (await demo(page)).serials.filter((s: Serial) => free.includes(s.serial) && s.document_id);
    expect(sold.map((s: Serial) => s.serial)).toEqual([scanned]);
  });

  test('revient à la recherche après la vente sur un téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await add(page, 'Souris USB');
    await page.getByRole('button', { name: 'Encaisser', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Encaisser \d/ }).click();
    await page.getByRole('button', { name: 'Nouvelle vente' }).click();
    await page.waitForTimeout(600);
    expect(await page.locator('#content').evaluate((main) => main.scrollTop)).toBe(0);
  });

  test('vend à crédit, avec la remise du client, dans la limite de son plafond', async ({ page }) => {
    const { contacts } = await demo(page);
    type Contact = { id: string; first_name: string; last_name: string; credit_limit: number | null; usual_discount: number };
    const customer = (contacts as Contact[]).find((c) => c.credit_limit && c.credit_limit < 245_000 && Number(c.usual_discount) === 5)!;
    const name = `${customer.first_name} ${customer.last_name}`;

    await add(page, 'PC portable 14 pouces');
    await panel(page).getByRole('button', { name: 'À crédit' }).click();
    await panel(page).getByRole('button', { name: 'Enregistrer à crédit' }).click();
    await expect(panel(page).getByRole('alert')).toHaveText('Choisissez qui paiera plus tard.');

    await panel(page).getByRole('combobox', { name: 'Client' }).fill(name);
    await page.getByRole('option', { name: new RegExp(name) }).first().click();
    await expect(panel(page).getByText(/Remise de 5/)).toBeVisible();
    await panel(page).getByRole('button', { name: 'Enregistrer à crédit' }).click();
    await expect(panel(page).getByRole('alert')).toContainText('dépasse le plafond');
    await expect(panel(page).getByRole('link', { name: 'Ouvrir la fiche du client' })).toHaveAttribute('href', `/contacts/${customer.id}`);

    await page.getByRole('button', { name: /^Retirer PC portable 14 pouces/ }).click();
    await add(page, 'Câble USB-C 1 m');
    const before = (await demo(page)).documents.length;
    await panel(page).getByRole('button', { name: 'Orange Money' }).click();
    await panel(page).getByRole('button', { name: 'Encaisser 1 425 FCFA' }).dblclick();
    await expect(panel(page).getByText('Payé par Orange Money')).toBeVisible();
    expect((await demo(page)).documents.length).toBe(before + 1);
  });

  test('prend une partie maintenant et laisse le reste à payer', async ({ page }) => {
    await add(page, 'Souris sans fil');
    await panel(page).getByRole('button', { name: 'Autre montant' }).click();
    await panel(page).getByRole('textbox', { name: 'Autre montant' }).fill('2000');
    await panel(page).getByRole('button', { name: 'Encaisser 2 000 FCFA' }).click();
    await expect(panel(page).getByRole('alert')).toHaveText('Choisissez qui paiera plus tard.');
    await panel(page).getByRole('combobox', { name: 'Client' }).fill('a');
    await page.getByRole('option').first().click();
    await panel(page).getByRole('button', { name: '15 jours' }).click();
    await panel(page).getByRole('button', { name: 'Encaisser 2 000 FCFA' }).click();
    await expect(panel(page).getByText('Vente enregistrée')).toBeVisible();
    const { documents } = await demo(page);
    const [sale] = documents.filter((d: { type: string }) => d.type === 'invoice').sort((a: { number: number }, b: { number: number }) => b.number - a.number);
    expect(Number(sale.paid)).toBe(2000);
    expect(Number(sale.owed)).toBe(Number(sale.total) - 2000);
  });

  test('change un prix, ajoute une réparation et met la vente en attente', async ({ page }) => {
    await add(page, 'Souris USB');
    const price = page.getByLabel('Prix unitaire de Souris USB');
    await price.fill('2000');
    await price.press('Tab');
    await search(page).fill('Réparation écran');
    await page.getByText(/^Ajouter «\sRéparation écran\s»/).click();
    await page.getByRole('textbox', { name: 'Prix', exact: true }).fill('15000');
    await page.keyboard.press('Enter');
    await expect(panel(page).getByRole('button', { name: 'Encaisser 17 000 FCFA' })).toBeVisible();

    await panel(page).getByRole('button', { name: 'Mettre en attente' }).click();
    await expect(page.getByText(/^La vente est vide/)).toBeVisible();
    await page.getByRole('button', { name: /Reprendre/ }).click();
    await expect(panel(page).getByRole('button', { name: 'Encaisser 17 000 FCFA' })).toBeVisible();

    await panel(page).getByRole('button', { name: 'Faire un devis' }).click();
    await expect(panel(page).getByRole('alert')).toHaveText('Choisissez un client pour continuer.');
    await panel(page).getByRole('combobox', { name: 'Client' }).fill('a');
    await page.getByRole('option').first().click();
    await panel(page).getByRole('button', { name: 'Faire un devis' }).click();
    await expect(panel(page).getByText('Devis enregistré')).toBeVisible();
  });

  test('compte la quantité en cours de frappe quand on encaisse avec F2', async ({ page }) => {
    await add(page, 'Souris USB');
    await quantity(page, 'Souris USB').fill('3');
    await page.keyboard.press('F2');
    await expect(panel(page).getByText('Vente enregistrée')).toBeVisible();
    await expect(panel(page)).toContainText(/7\s500/);
  });

  test('n’ajoute pas un produit dont le code-barres ressemble seulement au code lu', async ({ page }) => {
    const code = await barcode(page, 'Souris USB');
    await search(page).fill(code.slice(0, -2));
    await search(page).press('Enter');
    await expect(page.getByText(`Aucun produit avec le code ${code.slice(0, -2)}`)).toBeVisible();
    await expect(page.getByLabel(/^Quantité de/)).toHaveCount(0);
  });

  test('ne perd pas la vente suivante quand la connexion revient', async ({ page, context }) => {
    // Both screens are already in the browser when the connection goes.
    await page.getByRole('link', { name: 'Clients', exact: true }).first().click();
    await expect(page.locator('#content h1')).toHaveText('Clients');
    await page.getByRole('link', { name: 'Vendre', exact: true }).first().click();
    await add(page, 'Souris USB');
    await context.setOffline(true);
    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(page.getByText(/^Pas de connexion/)).toBeVisible();
    // Away and back: the sale on its way can be neither changed nor put on hold.
    await page.getByRole('link', { name: 'Clients', exact: true }).first().click();
    await expect(page).toHaveURL(/contacts/);
    await page.getByRole('link', { name: 'Vendre', exact: true }).first().click();
    await search(page).fill('Casque Bluetooth');
    await search(page).press('Enter');
    await expect(quantity(page, 'Casque Bluetooth')).toHaveCount(0);
    await expect(quantity(page, 'Souris USB')).toHaveValue('1');
    const before = (await demo(page)).documents.length;
    await context.setOffline(false);
    await expect(page.getByText(/^La vente est vide/)).toBeVisible();
    expect((await demo(page)).documents.length).toBe(before + 1);
  });

  test('demande de finir l’ajout d’un nouveau client avant d’encaisser', async ({ page }) => {
    await add(page, 'Souris USB');
    await panel(page).getByRole('combobox', { name: 'Client' }).fill('Binta Fané');
    await page.getByRole('option', { name: /Ajouter/ }).click();
    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(panel(page).getByRole('alert')).toHaveText('Ajoutez ce client ou annulez, puis continuez.');
    await panel(page).getByRole('button', { name: 'Ajouter', exact: true }).click();
    await panel(page).getByRole('button', { name: /^Encaisser/ }).click();
    await expect(panel(page).getByText('Vente enregistrée')).toBeVisible();
    await expect(panel(page).getByText('Binta Fané')).toBeVisible();
  });

  test('n’ajoute pas ce qui s’approche seulement, et refuse un numéro WhatsApp trop court', async ({ page }) => {
    await search(page).fill('cable iphone');
    await expect(page.getByRole('option', { name: /^Câble/ }).first()).toBeVisible();
    await search(page).press('Enter');
    await expect(page.getByLabel(/^Quantité de/)).toHaveCount(0);
    await search(page).press('ArrowDown');
    await search(page).press('Enter');
    await expect(page.getByLabel(/^Quantité de Câble/)).toHaveCount(1);

    await page.keyboard.press('F2');
    await panel(page).getByLabel('Numéro WhatsApp').fill('12');
    await panel(page).getByRole('button', { name: 'Envoyer le reçu sur WhatsApp' }).click();
    await expect(panel(page).getByText(/^Ce numéro est trop court/)).toBeVisible();
    await expect(panel(page).getByLabel('Numéro WhatsApp')).toBeFocused();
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
    for (const name of ['Souris USB', 'Clé USB 64 Go', 'Clé USB 64 Go']) {
      await input.fill(await barcode(page, name));
      await input.press('Enter');
      await expect(scanner.getByText(`${name} ajouté`)).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(scanner).toHaveCount(0);
    await page.getByRole('button', { name: 'Scanner' }).click();
    await scanner.getByRole('button', { name: 'Encaisser 14 500 FCFA' }).click();
    await expect(page.getByText('Vente enregistrée')).toBeInViewport();
    const overflow = await page.evaluate(() => {
      const main = document.querySelector('main')!;
      return main.scrollWidth - main.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
