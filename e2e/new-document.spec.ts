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
    await expect(rice.getByLabel('Prix unitaire')).toBeFocused();
    await rice.getByLabel('Remise').fill('10');
    await expect(rice.getByLabel('Prix unitaire')).toHaveValue(/14\s500/);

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
    await expect(page.getByText('Écrivez un numéro de série par pièce')).toBeVisible();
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

  test('livre et facture une commande en deux fois, avec sa remise', async ({ page }) => {
    await page.goto('/documents/new?type=order&contact=demo-contact-1');
    await add(page, 'RIZ-001');
    await line(page, 'Riz 25 kg').getByLabel('Quantité').fill('10');
    await panel(page).getByRole('button', { name: 'Passer en FCFA' }).click();
    await panel(page).getByLabel('Remise sur le total').fill('1000');
    await page.getByRole('button', { name: 'Enregistrer la commande' }).click();
    const order = (await page.getByRole('link', { name: 'Voir le document' }).getAttribute('href')) as string;
    const invoice = `/documents/new?type=invoice&source=${order.split('/').pop()}`;

    await page.goto(invoice);
    await expect(panel(page).getByLabel('Remise sur le total')).toHaveValue(/^1\s000$/);
    await line(page, 'Riz 25 kg').getByLabel('Quantité').fill('4');
    await expect(panel(page).getByLabel('Remise sur le total')).toHaveValue('400');
    await page.getByRole('button', { name: 'Créer la facture', exact: true }).click();
    await expect(page.getByText(/^Facture prête pour/)).toBeVisible();

    await page.goto(invoice);
    await expect(page.getByText(/^Seulement ce qui reste de/)).toBeVisible();
    await expect(line(page, 'Riz 25 kg').getByLabel('Quantité')).toHaveValue('6');
    await expect(panel(page).getByLabel('Remise sur le total')).toHaveValue('600');
    await page.getByRole('button', { name: 'Créer la facture', exact: true }).click();
    await expect(page.getByText(/^Facture prête pour/)).toBeVisible();

    await page.goto(invoice);
    await expect(page.getByText(/^Tout est déjà facturé/)).toBeVisible();
    // Charged, but still to deliver.
    await page.goto(order);
    await expect(page.getByRole('link', { name: 'Facturer' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Bon de livraison' }).click();
    await expect(line(page, 'Riz 25 kg').getByLabel('Quantité')).toHaveValue('10');
  });

  test('prévient quand la quantité dépasse le stock', async ({ page }) => {
    await page.goto('/documents/new?contact=demo-contact-1');
    await add(page, 'RIZ-001');
    await expect(page.getByText(/^Seulement \d+\sen stock/)).toHaveCount(0);
    await line(page, 'Riz 25 kg').getByLabel('Quantité').fill('9000');
    await expect(page.getByText(/^Seulement \d+\sen stock/)).toBeVisible();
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

  test('écrit une note, envoie et imprime depuis l’écran de fin', async ({ page }) => {
    await page.goto('/documents/new?type=quote&contact=demo-contact-1');
    await add(page, 'RIZ-001');
    await page.getByLabel('Note pour le client').fill('Livraison samedi matin');
    await page.getByRole('button', { name: 'Créer le devis' }).click();
    await expect(page.getByText(/^Devis prêt pour/)).toBeVisible();

    const saved = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Envoyer sur WhatsApp' }).click();
    expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
    await expect(page.getByRole('button', { name: 'Envoyé' })).toBeVisible();
    await page.getByRole('button', { name: 'Imprimer ou PDF' }).click();
    await page.getByRole('menuitem', { name: 'Imprimer' }).click();
    const calls = await page.evaluate(() => (window as unknown as { calls: string[] }).calls);
    expect(calls[0]).toContain('https://wa.me/');
    expect(calls.at(-1)).toBe('print');

    // The paper has the receipt alone, with the note.
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.receipt').getByText('Livraison samedi matin')).toBeVisible();
    await expect(page.getByText(/^Devis prêt pour/)).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('link', { name: 'Voir le document' }).click();
    await expect(page.getByRole('article').getByText('Livraison samedi matin')).toBeVisible();
  });

  test('propose les bons tant qu’il reste à livrer', async ({ page }) => {
    const links = (name: string) => page.getByLabel('Paiement et suite').getByRole('link', { name });
    await page.goto('/documents/new?type=order&contact=demo-contact-1');
    await add(page, 'RIZ-001');
    await page.getByRole('button', { name: 'Enregistrer la commande' }).click();
    const order = (await page.getByRole('link', { name: 'Voir le document' }).getAttribute('href')) as string;

    // Goods can travel first, and be signed for on arrival.
    await page.goto(order);
    await links('Bon de transport').click();
    await expect(page).toHaveURL(/type=transport_note&source=/);
    await page.getByRole('button', { name: 'Créer le bon de transport' }).click();
    await expect(page.getByText(/^Bon de transport prêt/)).toBeVisible();
    await page.goto(order);
    await expect(links('Bon de livraison')).toBeVisible();
    await expect(links('Bon de transport')).toHaveCount(0);

    await links('Bon de livraison').click();
    await page.getByRole('button', { name: 'Créer le bon de livraison' }).click();
    await expect(page.getByText(/^Bon de livraison prêt/)).toBeVisible();
    await page.goto(order);
    await expect(links('Facturer')).toBeVisible();
    await expect(links('Bon de livraison')).toHaveCount(0);
  });

  test('facture les livraisons depuis la page du client, sans proposer de les livrer encore', async ({ page }) => {
    for (const customer of ['contacts/demo-contact-1', 'companies/demo-company-1']) {
      await page.goto(`/${customer}`);
      await page.getByRole('link', { name: 'Facturer les livraisons' }).click();
      await expect(page.getByRole('checkbox')).toHaveCount(3);
      await expect(page.getByRole('button', { name: 'Changer' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Tout cocher' }).click();
    // Something more is charged: the deliveries are still done.
    await add(page, 'Sucre 1 kg');
    await page.getByRole('button', { name: 'Créer la facture groupée' }).click();
    await page.getByRole('link', { name: 'Voir le document' }).click();
    await expect(page.getByText(/^Document facturé/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /^Bon de (livraison|transport)$/ })).toHaveCount(0);

    await page.goto('/contacts/demo-contact-1');
    await expect(page.getByRole('heading', { name: 'Documents' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Facturer les livraisons' })).toHaveCount(0);
  });
});
