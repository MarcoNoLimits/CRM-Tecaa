import { expect, test, type Page } from '@playwright/test';

const panel = (page: Page) => page.getByRole('complementary', { name: 'Résumé' });
const line = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const add = async (page: Page, text: string) => {
  await page.getByRole('combobox', { name: 'Ajouter un produit' }).fill(text);
  await page.keyboard.press('Enter');
};
/** Chooses a sample customer by typing the name, as someone would. */
const choose = async (page: Page, name: string) => {
  await page.getByRole('combobox', { name: 'Client' }).fill(name);
  await page.getByRole('option').first().click();
  await expect(page.getByRole('button', { name: 'Changer' })).toBeVisible();
};

test.describe('Nouveau document', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
  });

  test('fait une facture avec un prix modifié, une remise et un service', async ({ page }) => {
    await page.goto('/documents/new');
    await expect(page.getByText('Le client paie plus tard. Le stock baisse tout de suite.')).toBeVisible();

    // Nothing is sent while something is missing.
    await page.getByRole('button', { name: 'Créer la facture', exact: true }).click();
    await expect(page.getByText('Ajoutez au moins un produit ou un service.')).toBeVisible();

    await add(page, 'RIZ-001');
    await add(page, 'riz 25');
    const rice = line(page, 'Riz 25 kg');
    await expect(rice.getByLabel('Quantité')).toHaveValue('2');
    // Typing over a price replaces it, also when the field is reached with the Tab key.
    await rice.getByLabel('Quantité').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.type('13000');
    await expect(rice.getByLabel('Prix unitaire')).toHaveValue('13000');
    await expect(rice.getByText(/Prix normal\s:\s14\s500\sFCFA/)).toBeVisible();
    await rice.getByLabel('Prix unitaire').fill('12000');
    await expect(rice.getByText(/Vous perdez de l’argent à ce prix/)).toBeVisible();
    await rice.getByRole('button', { name: 'Remettre le prix normal' }).click();
    await expect(rice.getByLabel('Prix unitaire')).toHaveValue(/14\s500/);
    await rice.getByLabel('Remise').fill('10');

    await page.getByRole('button', { name: 'Ajouter un service ou autre chose' }).click();
    await line(page, 'Service').getByLabel('Produit ou service').fill('Livraison');
    await line(page, 'Livraison').getByLabel('Prix unitaire').fill('1900');
    await expect(panel(page).getByText('28 000 FCFA')).toBeVisible();

    await panel(page).getByRole('combobox', { name: 'Client' }).fill('Client Nouveau');
    await page.keyboard.press('Enter');
    await page.getByLabel('Numéro WhatsApp').fill('70 00 00 00');
    await page.keyboard.press('Enter');
    await expect(panel(page).getByText('Client Nouveau')).toBeVisible();
    await expect(panel(page).getByText('Ne doit rien.')).toBeVisible();

    await panel(page).getByLabel('Délai de paiement').selectOption('15');
    await page.getByRole('button', { name: 'Créer la facture', exact: true }).click();
    await expect(page.getByText('Facture prête pour Client Nouveau')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Envoyer sur WhatsApp' })).toBeVisible();

    await page.getByRole('button', { name: 'Créer un autre document' }).click();
    await expect(line(page, 'Riz 25 kg')).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Client' })).toBeVisible();
  });

  test('encaisse un client de passage et demande les numéros de série', async ({ page }) => {
    await page.goto('/documents/new?type=paid');
    await add(page, 'Téléphone 4G');
    await panel(page).getByRole('button', { name: 'Orange Money' }).click();
    await page.getByRole('button', { name: 'Encaisser' }).click();
    await expect(page.getByText('Donnez un numéro de série par pièce')).toBeVisible();
    await page.getByLabel('Numéro de série').fill('TEST-1');
    await page.getByRole('button', { name: 'Encaisser' }).click();
    await expect(page.getByText('Facture et reçu prêts')).toBeVisible();
    await page.getByRole('link', { name: 'Voir le document' }).click();
    await expect(page).toHaveURL(/\/documents\/[\w-]{36}$/);
  });

  test('regroupe les livraisons d’un client sur une facture', async ({ page }) => {
    await page.goto('/documents/new?type=grouped&contact=demo-contact-1');
    await expect(page.getByRole('checkbox')).toHaveCount(3);
    await page.getByRole('button', { name: 'Tout cocher' }).click();
    // Three times 2 bags of rice and 3 cans of oil.
    await expect(line(page, 'Riz 25 kg').getByLabel('Quantité')).toHaveValue('6');
    await expect(line(page, 'Huile 5 L').getByLabel('Quantité')).toHaveValue('9');
    await expect(panel(page).locator('.type-title')).toHaveText(/145\s500\sFCFA/);
    await page.getByRole('checkbox').first().click();
    await expect(line(page, 'Riz 25 kg').getByLabel('Quantité')).toHaveValue('4');
    await page.getByRole('button', { name: 'Créer la facture groupée' }).click();
    await expect(page.getByText(/^Facture groupée prête pour/)).toBeVisible();

    await page.goto('/documents/new?type=grouped&contact=demo-contact-1');
    await expect(page.getByRole('checkbox')).toHaveCount(1);
  });

  test('refuse de dépasser le plafond du client', async ({ page }) => {
    await page.goto('/documents/new?contact=demo-contact-49');
    await add(page, 'RIZ-001');
    await line(page, 'Riz 25 kg').getByLabel('Quantité').fill('30');
    await expect(panel(page).getByText(/^Dépasse le plafond de/)).toBeVisible();
    await page.getByRole('button', { name: 'Créer la facture', exact: true }).click();
    await expect(page.getByText('Cette vente dépasse le plafond du client')).toBeVisible();
  });

  test('part d’un prospect, puis d’un devis, et change de type sans rien perdre', async ({ page }) => {
    await page.goto('/documents/new?type=quote&deal=demo-deal-51');
    await expect(page.getByRole('button', { name: 'Changer' })).toBeVisible();
    await expect(page.getByLabel('Produit ou service')).not.toHaveValue('');
    await page.getByRole('button', { name: 'Créer le devis' }).click();
    await expect(page.getByText(/^Devis prêt pour/)).toBeVisible();
    const link = await page.getByRole('link', { name: 'Voir le document' }).getAttribute('href');
    const total = await page.locator('aside .type-title').innerText();

    await page.goto(`/documents/new?type=order&copy=${link?.split('/').pop()}`);
    await expect(panel(page).locator('.type-title')).toHaveText(total);
    await expect(page.getByRole('button', { name: 'Enregistrer la commande' })).toBeVisible();

    await page.goto(`/documents/new?type=invoice&source=${link?.split('/').pop()}`);
    await expect(panel(page).locator('.type-title')).toHaveText(total);
    await page.getByRole('button', { name: 'Bon de transport' }).click();
    await page.getByLabel('Livrer à').fill('Kalaban Coura');
    await page.getByLabel('Véhicule').fill('BA 0000 MD');
    await page.getByLabel('Trajet').fill('Hamdallaye, Kalaban Coura');
    await expect(panel(page).locator('.type-title')).toHaveText(total);
    await page.getByRole('button', { name: 'Créer le bon de transport' }).click();
    await expect(page.getByText(/^Bon de transport prêt pour/)).toBeVisible();
  });

  test('trouve un client au clavier et tient sur un téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const type of ['invoice', 'paid', 'quote', 'proforma', 'order', 'delivery_note', 'transport_note', 'grouped']) {
      await page.goto(`/documents/new?type=${type}`);
      await expect(page.getByRole('combobox', { name: 'Client' })).toBeVisible();
      expect(await page.evaluate(() => document.querySelector('main')!.scrollWidth - document.querySelector('main')!.clientWidth), type).toBeLessThanOrEqual(0);
    }
    await page.goto('/documents/new');
    await add(page, '2000000000015');
    await expect(line(page, 'Riz 25 kg')).toBeVisible();
    const field = page.getByRole('combobox', { name: 'Client' });
    await field.fill('badala');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await choose(page, 'Restaurant Badala');
  });
});
