import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const input = (page: Page, label: string) => page.getByLabel(label, { exact: true });

test.describe('Importer des produits', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
    await page.goto('/products/import');
    await expect(page.getByRole('heading', { name: 'Ajouter plusieurs produits' })).toBeVisible();
  });

  test('lit un fichier, corrige une ligne, enregistre puis annule', async ({ page }) => {
    const csv = 'Désignation;PA;PV;Qté\nZeste test;100;150;12\nMiel test;200;;3\nMiel test;200;300;3\n';
    await page.locator('input[type=file]').setInputFiles({ name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'latin1') });
    await expect(page.getByText('liste.csv, 3 lignes. Rien n’est enregistré avant votre accord.')).toBeVisible();
    await page.getByRole('button', { name: 'À corriger (1)' }).click();
    await input(page, 'Nom, Miel test').fill('Miel doux test');
    await input(page, 'Prix de vente, Miel doux test').fill('1 250');
    // The corrected line stays in view.
    await expect(input(page, 'Prix de vente, Miel doux test')).toHaveValue('1 250');
    await page.getByRole('button', { name: 'Ajouter 3 produits' }).click();
    await expect(page.getByText('3 produits ajoutés')).toBeVisible();
    await page.getByRole('button', { name: 'Annuler l’import' }).click();
    await expect(page.getByText('L’import est annulé.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ajouter 3 produits' })).toBeEnabled();
  });

  test('colle des lignes sans titres et choisit les colonnes', async ({ page }) => {
    await page.getByRole('button', { name: 'Lire les lignes' }).click();
    await expect(page.getByRole('alert')).toHaveText('Collez d’abord vos lignes dans la case.');
    await input(page, 'Lignes copiées').fill('Zeste test\t14 500\nMiel test\t2.500');
    await page.getByRole('button', { name: 'Lire les lignes' }).click();
    await expect(page.getByRole('button', { name: 'À corriger (2)' })).toBeVisible();
    await input(page, 'Prix de vente').selectOption({ label: 'Colonne 2 (14 500)' });
    await expect(page.getByRole('button', { name: 'Ajouter 2 produits' })).toBeEnabled();
  });

  test('garde le type du produit, reconnu ou choisi', async ({ page }) => {
    await input(page, 'Lignes copiées').fill('Nom\tRAYON\tPV\tGroupe\nZeste test\tÉpicerie\t100\tBio');
    await page.getByRole('button', { name: 'Lire les lignes' }).click();
    await expect(input(page, 'Type, Zeste test')).toHaveValue('Épicerie');
    await input(page, 'Type').selectOption({ label: 'Groupe' });
    await expect(input(page, 'Type, Zeste test')).toHaveValue('Bio');
    await page.getByRole('button', { name: 'Ajouter 1 produit' }).click();
    await expect(page.getByText('1 produit ajouté')).toBeVisible();
    await page.goto('/products?q=Zeste');
    await page.getByRole('link', { name: /Zeste test/ }).first().click();
    await expect(page.locator('#content')).toContainText('Bio');
  });

  test('remplit le tableau au clavier, Entrée passe à la ligne suivante', async ({ page }) => {
    await page.getByRole('button', { name: 'Ouvrir le tableau' }).click();
    const names = page.getByLabel(/^Nom, /);
    await expect(names).toHaveCount(5);
    await names.first().click();
    for (let i = 1; i <= 6; i++) {
      await page.keyboard.type(`Zeste ${i}`);
      await page.keyboard.press('Enter');
    }
    await expect(names).toHaveCount(7);
    await expect(names.nth(5)).toHaveValue('Zeste 6');
    await expect(page.getByRole('button', { name: 'Ajouter les produits' })).toBeDisabled();
  });

  test('le modèle téléchargé se relit, et un mauvais fichier est expliqué', async ({ page }) => {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger un modèle' }).click();
    const download = await waiting;
    expect(download.suggestedFilename()).toBe('liste-produits.xlsx');
    const file = page.locator('input[type=file]');
    await file.setInputFiles({ name: 'vieux.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0]) });
    await expect(page.getByRole('alert')).toContainText('ancien format');
    await file.setInputFiles({ name: 'liste.xlsx', mimeType: '', buffer: readFileSync(await download.path()) });
    await expect(page.getByText('Toutes les colonnes ont été reconnues.')).toBeVisible();
    await expect(input(page, 'Code-barres, Spaghetti 500 g')).toHaveValue('6130012011035');
    await expect(input(page, 'Type, Spaghetti 500 g')).toHaveValue('Alimentation');
  });
});
