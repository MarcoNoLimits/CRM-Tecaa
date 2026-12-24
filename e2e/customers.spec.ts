import { expect, test } from '@playwright/test';

test('customers are private', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page).toHaveURL(/login/);
});

test.describe('Customers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
  });

  test('adds a customer with credit, changes everything, then deletes them', async ({ page }) => {
    await page.goto('/contacts');
    await expect(page.getByText('240 clients')).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toContainText('de retard');

    const form = page.getByRole('complementary', { name: 'Ajouter un client' });
    await form.getByRole('button', { name: 'Enregistrer le client' }).click();
    await expect(form.getByText('Écrivez un nom.')).toBeVisible();
    await form.getByLabel('Nom').fill('Zuleïca Ben Test');
    await form.getByLabel('Numéro WhatsApp').fill('+223 70 11 22 33');
    await form.getByRole('button', { name: 'Ajouter un crédit ou une remise' }).click();
    await form.getByLabel('Délai de paiement').selectOption('15');
    await form.getByLabel('Peut devoir jusqu’à').fill('250000');
    await form.getByLabel('Remise habituelle').fill('5');
    await form.getByRole('button', { name: 'Enregistrer le client' }).click();
    await expect(page.getByText('Zuleïca Ben Test est enregistré.')).toBeVisible();
    await expect(page.getByText('241 clients')).toBeVisible();

    await page.getByRole('searchbox', { name: 'Chercher un client' }).fill('test zuleica');
    const row = page.getByRole('row', { name: /Zuleïca/ });
    await expect(row).toContainText('Ne doit rien');
    await expect(row).toContainText(/15\sjours/);
    await expect(row).toContainText(/250\s000/);
    await expect(row).toContainText(/5\s%/);
    await row.click();
    await expect(page.getByRole('heading', { name: 'Zuleïca Ben Test' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Appeler' })).toHaveAttribute('href', 'tel:+22370112233');
    await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /wa\.me\/22370112233/);
    await expect(page.getByRole('link', { name: 'Nouvelle vente' })).toHaveAttribute('href', /type=paid&contact=/);

    await page.getByRole('button', { name: 'Changer crédit et remise' }).click();
    await page.getByLabel('Délai de paiement').selectOption('30');
    await page.getByLabel('Peut devoir jusqu’à').fill('');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByText(/30\sjours/)).toBeVisible();
    await expect(page.getByText('Aucun', { exact: true })).toBeVisible();

    await page.getByLabel('Ajouter une note').fill('Livrer le matin');
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await expect(page.getByText('Livrer le matin')).toBeVisible();

    await page.getByRole('button', { name: 'Modifier' }).click();
    const drawer = page.getByRole('dialog', { name: 'Modifier le client' });
    await drawer.getByLabel('Nom').fill('Zuleïca Changée');
    await drawer.getByLabel('Entreprise').selectOption({ label: 'Restaurant Badala' });
    await drawer.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { name: 'Zuleïca Changée' })).toBeVisible();
    await page.reload();
    await page.getByRole('link', { name: 'Restaurant Badala' }).click();
    await expect(page.getByRole('heading', { name: 'Restaurant Badala' })).toBeVisible();
    await page.getByRole('link', { name: /Zuleïca Changée/ }).click();

    await page.getByRole('button', { name: 'Supprimer le client' }).click();
    await page.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(page.getByText('240 clients')).toBeVisible();
  });

  test('a deleted customer still owes what they owed', async ({ page, context }) => {
    await context.route('https://wa.me/**', (route) => route.fulfill({ body: '' }));
    await page.goto('/contacts');
    const link = page.getByRole('row').nth(1).getByRole('link');
    const name = await link.innerText();
    await link.click();
    const popup = page.waitForEvent('popup');
    await page.getByRole('button', { name: new RegExp(`^Relancer.*${name}`) }).click();
    await popup;
    await expect(page.getByText(/^Dernière relance/)).toBeVisible();
    await page.getByRole('button', { name: 'Supprimer le client' }).click();
    await page.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(page.getByText('239 clients')).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toContainText(name);
    await expect(page.getByText('11 clients')).toBeVisible();
  });

  test('adds and deletes a company', async ({ page }) => {
    await page.goto('/companies');
    await expect(page.getByText('48 entreprises')).toBeVisible();
    await page.getByRole('button', { name: 'Ajouter une entreprise' }).click();
    const drawer = page.getByRole('dialog', { name: 'Ajouter une entreprise' });
    await drawer.getByLabel('Nom').fill('Pharmacie Zèbre');
    await drawer.getByRole('button', { name: 'Enregistrer l’entreprise' }).click();
    await expect(drawer).toBeHidden();
    await page.getByRole('searchbox').fill('zebre');
    await page.getByRole('link', { name: 'Pharmacie Zèbre' }).click();
    await expect(page.getByRole('heading', { name: 'Pharmacie Zèbre' })).toBeVisible();
    await page.getByRole('button', { name: 'Supprimer l’entreprise' }).click();
    await page.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(page.getByText('48 entreprises')).toBeVisible();
  });
});
