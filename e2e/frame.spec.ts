import { expect, test, type Page } from '@playwright/test';

// The login, the menu, the search, the settings and what stops someone from getting in.
// Nothing here may reach the real database: its answers are made up.

const DATABASE = /supabase\.co/;
const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
  body: JSON.stringify(body),
});

test.beforeEach(async ({ page }) => {
  await page.route(DATABASE, (route) => route.abort());
});

const openDemo = async (page: Page, path = '') => {
  await page.goto('/demo');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (path) await page.goto(path);
};

test.describe('Connexion', () => {
  const fill = async (page: Page, email: string, password: string) => {
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe').fill(password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
  };

  test('est demandée pour chaque écran', async ({ page }) => {
    for (const path of ['/', '/contacts', '/pipeline', '/settings']) {
      await page.goto(path);
      await expect(page).toHaveURL(/login/);
    }
    await expect(page.getByRole('button', { name: /créer un compte/i })).toHaveCount(0);
  });

  test('explique ce qui ne va pas', async ({ page }) => {
    await page.goto('/login');
    await fill(page, 'awa', '');
    await expect(page.getByText('Écrivez votre e-mail complet')).toBeVisible();
    await expect(page.getByText('Écrivez votre mot de passe')).toBeVisible();

    await fill(page, 'awa@example.com', 'secret');
    await expect(page.getByRole('alert')).toContainText('Pas de connexion');

    await page.route(/auth\/v1\/token/, (route) =>
      route.fulfill(json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)),
    );
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('alert')).toContainText('E-mail ou mot de passe incorrect');
  });

  test('change de langue et ouvre la démo', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Français' }).click();
    await page.getByRole('button', { name: 'Essayer la démo, sans compte' }).click();
    await expect(page.getByRole('button', { name: 'Quitter la démo' })).toBeVisible();
    await page.getByRole('button', { name: 'Recommencer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Quitter la démo' }).click();
    await expect(page).toHaveURL(/login/);
  });
});

test.describe('Accès', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const user = { id: '10000000-0000-0000-0000-000000000001', email: 'awa@example.com', user_metadata: {}, app_metadata: {}, aud: 'authenticated' };
      const session = { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 9e6, expires_at: 9e9, user };
      localStorage.setItem('crm-tecaa-auth', JSON.stringify(session));
    });
  });

  test('refuse un compte qui n’est pas sur la liste', async ({ page }) => {
    await page.route(/rest\/v1\/members/, (route) => route.fulfill(json([])));
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Pas d’accès à cet espace' })).toBeVisible();
    await expect(page.getByText('awa@example.com')).toBeVisible();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL(/login/);
  });

  test('propose de réessayer quand la base est injoignable', async ({ page }) => {
    test.slow();
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'L’application ne répond pas' })).toBeVisible({ timeout: 15_000 });
    // It tries again by itself first.
    const retry = page.getByRole('button', { name: 'Réessayer' });
    await expect(retry).toBeEnabled({ timeout: 25_000 });
    await page.route(/rest\/v1\/members/, (route) => route.fulfill(json([])));
    await retry.click();
    await expect(page.getByRole('heading', { name: 'Pas d’accès à cet espace' })).toBeVisible();
  });
});

test.describe('Recherche', () => {
  test('trouve clients, produits, documents, prospects et écrans au clavier', async ({ page }) => {
    await openDemo(page);
    const opener = page.getByRole('button', { name: 'Rechercher' }).first();
    await opener.click();
    const search = page.getByRole('combobox', { name: 'Rechercher' });
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();

    await page.keyboard.press('Control+k');
    await search.fill('cle usb 64');
    await expect(page.getByRole('group', { name: 'Produits' }).getByRole('option').first()).toContainText('Clé USB 64 Go');
    await search.fill('zzzz');
    await expect(page.getByText('Rien trouvé pour')).toBeVisible();

    await search.fill('FA 12');
    const documents = page.getByRole('group', { name: 'Documents' });
    await expect(documents.getByRole('option').first()).toContainText('/0012');

    await search.fill('reglages');
    await expect(page.getByRole('option')).toHaveCount(1);
    await expect(search).toHaveAttribute('aria-activedescendant', (await page.getByRole('option').getAttribute('id'))!);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('la recherche ouvre un prospect, puis rend le clavier à la page', async ({ page }) => {
  await openDemo(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Rechercher' }).fill('cle usb 32');
  await page.getByRole('group', { name: 'Prospects' }).getByRole('option').first().click();
  await expect(page).toHaveURL(/pipeline/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#content')).toBeFocused();
});

test.describe('Raccourcis', () => {
  test('ouvrent un formulaire, sauf en écrivant ou avec une fenêtre ouverte', async ({ page }) => {
    await openDemo(page, '/settings');
    const field = page.getByLabel('Nom du commerce');
    await field.press('End');
    await field.pressSequentially('cdt');
    await expect(field).toHaveValue(/cdt$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const link = page.getByRole('link', { name: 'Produits' });
    await link.focus();
    // A letter counts only alone: a barcode reader types several at once.
    await page.waitForTimeout(300);
    await page.keyboard.press('c');
    const form = page.getByRole('dialog', { name: /client/ });
    await expect(form).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).focus();
    await page.keyboard.press('t');
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(form).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(link).toBeFocused();
  });
});

test.describe('Réglages', () => {
  test('gardent les informations du commerce', async ({ page }) => {
    await openDemo(page, '/settings');
    await page.getByLabel('Nom du commerce').fill('');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Écrivez le nom à imprimer')).toBeVisible();
    await page.getByLabel('Nom du commerce').fill('Commerce Test');
    await page.getByLabel(/^TVA comprise/).fill('18');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Enregistré', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Nom du commerce')).toHaveValue('Commerce Test');
    await expect(page.getByLabel(/^TVA comprise/)).toHaveValue('18');
  });

  test('ajoutent, déplacent et suppriment une étape', async ({ page }) => {
    await openDemo(page, '/settings');
    const stages = page.locator('section', { hasText: 'Nouvelle étape' }).getByRole('listitem');
    await expect(stages).toHaveCount(5);
    await page.getByLabel('Nouvelle étape').fill('Visite');
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await expect(stages.nth(3)).toContainText('Visite');
    await page.getByRole('button', { name: 'Monter Visite' }).click();
    await expect(stages.nth(2)).toContainText('Visite');
    // Only the empty stage can go.
    await expect(page.getByRole('button', { name: 'Supprimer' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(stages).toHaveCount(5);
  });
});

test.describe('Téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('garde le clavier dans le menu et le ferme', async ({ page }) => {
    await openDemo(page);
    const opener = page.getByRole('button', { name: 'Menu' });
    await opener.click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu.getByRole('link', { name: 'Aujourd’hui' })).toHaveAttribute('aria-current', 'page');
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      expect(await menu.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await menu.getByRole('link', { name: 'Réglages' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await expect(menu).toHaveCount(0);
  });

  test('montre les fenêtres sur toute la largeur', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Rechercher' }).first().click();
    await page.getByRole('combobox', { name: 'Rechercher' }).fill('nouveau client');
    await page.getByRole('option', { name: 'Nouveau client' }).click();
    const box = (await page.getByRole('dialog', { name: /client/ }).boundingBox())!;
    expect(box.width).toBe(390);
    const close = (await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).boundingBox())!;
    expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
  });

  test('ne déborde pas', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await openDemo(page, '/settings');
    await expect(page.getByLabel('Nom du commerce')).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('main')!.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
