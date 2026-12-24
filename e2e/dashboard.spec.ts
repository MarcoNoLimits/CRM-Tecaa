import { expect, test, type Page } from '@playwright/test';

/** Rewrites the demo's saved data, then reloads. The demo saves after its first change, here a reminder. */
async function changeData(page: Page, emptied: string[]) {
  await page.evaluate((tables) => {
    const key = Object.keys(sessionStorage).find((name) => sessionStorage.getItem(name)?.includes('"documents"'));
    if (!key) throw new Error('The demo has not saved its data');
    const data = JSON.parse(sessionStorage.getItem(key) ?? '{}');
    for (const table of tables) data[table] = [];
    sessionStorage.setItem(key, JSON.stringify(data));
  }, emptied);
  await page.goto('/dashboard');
}

const remindFirst = async (page: Page) => {
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: /^Relancer / }).first().click();
  return popup;
};

test.describe('Aujourd’hui', () => {
  test.beforeEach(async ({ page, context }) => {
    await context.route(/wa\.me|whatsapp\.com/, (route) => route.fulfill({ body: 'WhatsApp' }));
    await page.goto('/demo');
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  });

  test('one switch changes the sales chart and the best sellers', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Ventes par jour, FCFA' })).toBeVisible();
    const today = page.getByRole('button', { name: /^Aujourd’hui, jusqu’ici/ });
    await expect(today).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /^Hier/ }).click();
    await expect(today).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: 'Ce mois-ci' }).click();
    await expect(page.getByRole('heading', { name: 'Ventes par semaine, FCFA' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Meilleures ventes, FCFA' })).toBeVisible();
  });

  test('reminds a customer on WhatsApp', async ({ page }) => {
    const popup = await remindFirst(page);
    expect(popup.url()).toMatch(/wa\.me|whatsapp\.com/);
    await expect(page.getByText('Relance envoyée')).toBeVisible();
  });

  test('leads to restocking, to a sale and to the till', async ({ page }) => {
    await page.getByRole('link', { name: /Épuisé$/ }).first().click();
    await expect(page).toHaveURL(/\/restock\?product=.+/);
    await page.goto('/dashboard');
    await page.getByRole('link', { name: /^FA / }).first().click();
    await expect(page).toHaveURL(/\/documents\/.+/);
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Nouvelle vente' }).click();
    await expect(page).toHaveURL(/\/till$/);
  });

  test('tells a new shop where to start', async ({ page }) => {
    await remindFirst(page);
    await changeData(page, ['documents', 'document_items', 'payments', 'reminders', 'products']);
    await expect(page.getByText('Commencez par ajouter vos produits')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dernières ventes' })).toBeHidden();
    await page.getByRole('button', { name: 'Ajouter un produit' }).click();
    await expect(page).toHaveURL(/\/products\/new$/);
  });
});
