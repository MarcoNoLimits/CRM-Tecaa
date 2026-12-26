import { expect, test, type Locator } from '@playwright/test';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** An amount loses its spaces when its field is entered: enter first, then replace. */
async function retype(field: Locator, value: string) {
  await field.click();
  await field.fill(value);
}

test.describe('Produits', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({ json: { product: { product_name: 'Câble tressé', brands: 'Kora', quantity: '1 m' } } }),
    );
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
    await page.goto('/products');
  });

  test('cherche par nom sans accent, référence et code-barres', async ({ page }) => {
    const search = page.getByLabel('Chercher un produit');
    for (const typed of ['ecran 27', 'ecr-002', '2000000000237']) {
      await search.fill(typed);
      await expect(page.locator('tbody tr')).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Écran 27 pouces Full HD' })).toBeVisible();
    }
    await search.fill('zzz');
    await expect(page.getByText('Aucun produit trouvé.')).toBeVisible();
  });

  test('dit ce qui manque avant d’enregistrer', async ({ page }) => {
    await page.goto('/products/new');
    const save = page.getByRole('button', { name: 'Enregistrer le produit' });
    await save.click();
    await expect(page.getByText('Écrivez le nom du produit')).toBeVisible();
    await expect(page.getByLabel('Nom', { exact: true })).toBeFocused();
    await page.getByLabel('Nom', { exact: true }).fill('Webcam');
    await save.click();
    await expect(page.getByText('Écrivez le prix de vente')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Prix de vente' })).toBeFocused();
  });

  test('sur un téléphone, montre le prix et la quantité juste après le nom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('columnheader').nth(1)).toHaveText('Prix, FCFA');
    await expect(page.getByRole('columnheader').nth(2)).toHaveText('Quantité');
    await expect(page.getByRole('columnheader').nth(2)).toBeInViewport({ ratio: 1 });
  });

  test('ajoute un produit scanné, change son stock, le modifie et le supprime', async ({ page }) => {
    await page.getByRole('button', { name: 'Scanner pour ajouter' }).click();
    const scanner = page.getByRole('dialog');
    await scanner.getByRole('textbox').fill('6001234567890');
    await scanner.getByRole('textbox').press('Enter');
    await expect(page).toHaveURL(/barcode=6001234567890/);
    await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('Kora Câble tressé 1 m');
    await expect(page.getByLabel('Référence')).toHaveValue('KOR-001');

    await page.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PIXEL });
    await expect(page.getByRole('button', { name: 'Changer la photo' })).toBeVisible();
    await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Ajouter un type' });
    await page.getByLabel('Nom du nouveau type').fill('Câbles');
    await page.getByRole('button', { name: 'Enregistrer le produit' }).click();
    await expect(page.getByText('Écrivez le prix de vente')).toBeVisible();
    await page.getByLabel('Prix d’achat').fill('1200');
    await page.getByLabel('Prix de vente', { exact: true }).fill('1000');
    await expect(page.getByText(/Vous perdez 200\sFCFA par pièce/)).toBeVisible();
    await retype(page.getByLabel('Prix d’achat'), '800');
    await page.getByLabel('Ajouter la TVA au prix de vente').click();
    await expect(page.getByText(/Le client paie 1\s180\sFCFA avec la TVA. Vous gagnez 200\sFCFA par pièce/)).toBeVisible();
    await page.getByLabel('En boutique').fill('12');
    await page.getByLabel('Fournisseur').selectOption({ label: 'Ajouter un fournisseur' });
    await page.getByLabel('Nom du nouveau fournisseur').fill('Grossiste Test');
    await page.getByRole('button', { name: 'Enregistrer le produit' }).click();

    await expect(page.getByText('Kora Câble tressé 1 m est dans vos produits')).toBeVisible();
    await expect(page.locator('dl')).toContainText(/1\s180\sFCFA/);
    await expect(page.locator('dl')).toContainText('Grossiste Test');
    const stock = page.getByRole('complementary', { name: 'Stock' });
    await stock.getByRole('button', { name: 'Retirer' }).click();
    await stock.getByLabel('Combien').fill('13');
    await expect(stock.getByText('Il n’y en a pas autant en stock')).toBeVisible();
    await retype(stock.getByLabel('Combien'), '2');
    await stock.getByLabel('Motif').fill('2 câbles abîmés');
    await stock.getByRole('button', { name: 'Mettre à jour le stock' }).click();
    await expect(page.getByRole('row', { name: /Retiré 2 câbles abîmés .*−2 10/ })).toBeVisible();
    await stock.getByRole('button', { name: 'Compter' }).click();
    await stock.getByLabel('Combien').fill('9');
    await stock.getByRole('button', { name: 'Mettre à jour le stock' }).click();
    await expect(page.getByRole('row', { name: /Compté Sans motif .*−1 9/ })).toBeVisible();

    await page.getByRole('button', { name: 'Modifier' }).click();
    await retype(page.getByLabel('Prix de vente', { exact: true }), '1250');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('dl')).toContainText(/1\s250\sFCFA/);
    await expect(page.locator('main img')).toBeVisible();

    await page.getByRole('button', { name: 'Modifier' }).click();
    await page.getByRole('button', { name: 'Supprimer ce produit' }).click();
    await page.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(page).toHaveURL(/\/products$/);
    await page.getByLabel('Chercher un produit').fill('Kora');
    await expect(page.getByText('Aucun produit trouvé.')).toBeVisible();
  });

  test('enregistre et ajoute un autre, et refuse un code déjà utilisé', async ({ page }) => {
    await page.goto('/products/new?barcode=2000000000015');
    await expect(page.getByText('Déjà utilisé par Clé USB 64 Go')).toBeVisible();
    await page.getByLabel('Code-barres').fill('');
    await page.getByLabel('Nom', { exact: true }).fill('Clé USB 128 Go');
    await expect(page.getByLabel('Référence')).toHaveValue('CLE-003');
    await page.getByLabel('Prix de vente', { exact: true }).fill('12000');
    await page.getByRole('button', { name: 'Enregistrer et ajouter un autre' }).click();
    await expect(page.getByText('Clé USB 128 Go est dans vos produits')).toBeVisible();
    await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('');
    await expect(page.getByLabel('Nom', { exact: true })).toBeFocused();
  });

  test('envoie les produits avec numéro de série vers Réappro', async ({ page }) => {
    await page.getByRole('link', { name: 'Téléphone 4G 64 Go' }).click();
    await expect(page.getByRole('heading', { name: 'Numéros de série en stock' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Aller à Réappro' })).toHaveAttribute('href', /\/restock\?product=/);
    await page.goto('/products/new');
    await page.getByLabel(/^Chaque pièce a son numéro de série/).click();
    await expect(page.getByText(/^Enregistrez d’abord le produit/)).toBeVisible();
    await expect(page.getByLabel('En boutique')).toHaveCount(0);
  });

  test('copie un produit', async ({ page }) => {
    await page.getByRole('link', { name: 'Clé USB 64 Go' }).click();
    await page.getByRole('link', { name: 'Copier' }).click();
    await expect(page.getByLabel('Nom', { exact: true })).toHaveValue(/^Clé USB 64\sGo$/);
    await expect(page.getByLabel('Référence')).toHaveValue('CLE-003');
    await expect(page.getByLabel('Code-barres')).toHaveValue('');
  });
});
