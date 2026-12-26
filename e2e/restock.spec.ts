import { expect, type Page, test } from '@playwright/test';

const plain = (text: string) => text.replace(/\s/g, ' ');
const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const supplier = (page: Page) => page.getByRole('combobox', { name: 'Fournisseur' });

async function addByName(page: Page, name: string) {
  await page.getByLabel('Ajouter un produit').fill(name);
  await page.getByRole('list', { name: 'Produits' }).getByRole('button', { name }).click();
  await expect(card(page, name).getByLabel('Quantité')).toBeFocused();
}

test.describe('Arrivage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
    await page.goto('/restock');
    await expect(page.getByRole('heading', { name: 'Arrivage', exact: true })).toBeVisible();
  });

  test('dit ce qui manque quand l’arrivage est vide', async ({ page }) => {
    await page.getByRole('button', { name: 'Ajouter au stock' }).click();
    await expect(page.getByText('Ajoutez au moins un produit.')).toBeVisible();
    await expect(page.getByLabel('Ajouter un produit')).toBeFocused();
  });

  test('ajoute un arrivage à payer plus tard, puis le marque payé', async ({ page }) => {
    await addByName(page, 'Souris USB');
    const mouse = card(page, 'Souris USB');
    const before = Number(/(\d+) en stock/.exec(plain(await mouse.innerText()))![1]);
    await mouse.getByLabel('Quantité').fill('30');
    await mouse.getByLabel('Prix d’achat unitaire').fill('1500');
    await mouse.getByLabel('Prix de vente').fill('2700');
    await expect(mouse).toContainText(`${before} en stock, puis ${before + 30}`);
    await expect(mouse).toContainText(/Vous gagnez 1\s200\sFCFA par pièce/);

    await page.getByRole('button', { name: 'Payer plus tard' }).click();
    await page.getByRole('button', { name: 'Ajouter au stock' }).click();
    await expect(page.getByText('Choisissez le fournisseur à payer plus tard.')).toBeVisible();

    await supplier(page).selectOption({ label: 'Ajouter un fournisseur' });
    await page.getByLabel('Nom du fournisseur').fill('Grossiste Sogoniko');
    await page.getByLabel('Téléphone').fill('76 00 00 00');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(supplier(page).locator('option:checked')).toHaveText('Grossiste Sogoniko');
    await page.getByRole('button', { name: 'Ajouter au stock' }).click();

    await expect(page.getByText(/1\sproduit ajouté au stock/)).toBeVisible();
    await expect(page.getByText(/Vous devez 45\s000\sFCFA à Grossiste Sogoniko/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Ce qui a changé' })).toContainText(String(before + 30));

    const row = page.getByRole('row', { name: /Grossiste Sogoniko/ });
    await row.getByRole('button', { name: 'Marquer payé' }).click();
    await row.getByRole('button', { name: 'Cliquez encore pour confirmer' }).click();
    await expect(row.getByText('Payé', { exact: true })).toBeVisible();
    await row.getByRole('button', { name: /Grossiste Sogoniko/ }).click();
    await expect(page.getByText('30 × Souris USB')).toBeVisible();

    await page.getByRole('button', { name: 'Ajouter un autre arrivage' }).click();
    await expect(page.getByText('Aucun produit dans cet arrivage.')).toBeVisible();
  });

  test('demande un numéro de série différent par pièce', async ({ page }) => {
    await addByName(page, 'Téléphone 4G 64 Go');
    await card(page, 'Téléphone 4G 64 Go').getByLabel('Quantité').fill('2');
    const serials = page.getByLabel('Numéros de série, un par ligne');
    const save = page.getByRole('button', { name: 'Ajouter au stock' });
    await serials.fill('NS-1');
    await save.click();
    await expect(page.getByText(/Il manque 1\snuméro/)).toBeVisible();
    await serials.fill('NS-1\nNS-1');
    await expect(page.getByText('NS-1 est écrit deux fois')).toBeVisible();
    await serials.fill('NS-1\nNS-2');
    await save.click();
    await expect(page.getByText(/1\sproduit ajouté au stock/)).toBeVisible();
  });

  test('garde les lignes quand un code-barres est inconnu', async ({ page }) => {
    await addByName(page, 'Souris USB');
    await page.keyboard.type('12');
    await page.getByLabel('Ajouter un produit').fill('6009999999999');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/products\/new\?barcode=6009999999999$/);
    await page.goto('/restock');
    await expect(card(page, 'Souris USB').getByLabel('Quantité')).toHaveValue('12');
  });

  test('taper dans un prix le remplace', async ({ page }) => {
    await addByName(page, 'Téléphone 4G 64 Go');
    await page.keyboard.type('2');
    await page.keyboard.press('Tab');
    await page.keyboard.type('60000');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Prix d’achat unitaire')).toHaveValue(/^60\s000$/);
  });

  test('commence avec le produit de l’adresse', async ({ page }) => {
    await page.goto('/restock?product=demo-product-1');
    await expect(page.getByLabel('Quantité')).toBeFocused();
    await expect(page).toHaveURL(/\/restock$/);
  });

  test('ouvre l’arrivage choisi dans l’historique d’un produit', async ({ page }) => {
    await page.goto('/products/demo-product-19');
    const link = page.getByRole('link', { name: /^Arrivage \d{4}\/\d+$/ }).first();
    await link.click();
    await expect(page).toHaveURL(/\/restock\?delivery=/);
    const opened = page.getByRole('table').getByRole('button', { expanded: true });
    await expect(opened).toHaveCount(1);
    await expect(opened).toBeFocused();
    await expect(opened).toBeInViewport();
    await expect(page.getByRole('listitem').filter({ hasText: 'PC portable 14 pouces' })).toBeVisible();
  });

  test('ouvre aussi un arrivage plus ancien que les premiers', async ({ page }) => {
    const deliveries = page.locator('[id^="delivery-button-"]');
    await expect(deliveries).toHaveCount(10);
    await page.getByRole('button', { name: 'Afficher plus' }).click();
    const id = await deliveries.last().getAttribute('id');
    await page.goto(`/restock?delivery=${id!.replace('delivery-button-', '')}`);
    await expect(deliveries).toHaveCount(11);
    await expect(deliveries.last()).toBeFocused();
    await expect(deliveries.last()).toHaveAttribute('aria-expanded', 'true');
    await expect(deliveries.last()).toBeInViewport();
  });

  test('dit quand l’arrivage de l’adresse n’existe pas', async ({ page }) => {
    await page.goto('/restock?delivery=inconnu');
    await expect(page.getByText('Arrivage introuvable')).toBeVisible();
  });
});
