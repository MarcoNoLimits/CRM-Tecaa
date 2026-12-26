import { expect, test, type Page } from '@playwright/test';

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('sends visitors who are not signed in to the login page', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page).toHaveURL(/login/);
});

test.describe('Prospects, tâches et activités', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.locator('#content h1')).toBeVisible();
  });

  const addLead = async (page: Page, title: string) => {
    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Ajouter un prospect' }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(drawer.getByText('Écrivez ce que le client veut.')).toBeVisible();
    await drawer.getByLabel('Ce que le client veut').fill(title);
    await drawer.getByLabel('Montant possible').fill('217500');
    await drawer.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(column(page, 'Nouveau').getByRole('article').first()).toContainText(title);
  };

  test('takes a lead from new to won, with its next step or its menu', async ({ page }) => {
    await addLead(page, 'Trois ordinateurs pour un bureau');
    const card = (name: string) => column(page, name).getByRole('article').filter({ hasText: 'Trois ordinateurs pour un bureau' });
    await expect(card('Nouveau')).toContainText(/217\s500\sFCFA/);
    await card('Nouveau').getByRole('button', { name: 'Contacter' }).click();
    await expect(card('En discussion').getByRole('button', { name: 'Trois ordinateurs pour un bureau', exact: true })).toBeFocused();
    await expect(card('En discussion').getByRole('link', { name: 'Envoyer un devis' })).toHaveAttribute(
      'href',
      /^\/documents\/new\?type=quote&deal=[\w-]+$/,
    );

    // With the keyboard only.
    await card('En discussion').getByRole('button', { name: 'Déplacer Trois ordinateurs pour un bureau' }).press('Enter');
    await page.getByRole('menuitem', { name: 'Devis envoyé' }).press('Enter');
    await card('Devis envoyé').getByRole('button', { name: 'Marquer gagné' }).click();
    await expect(card('Gagné')).toContainText('Devenu client');
    await page.reload();
    await expect(card('Gagné')).toBeVisible();
  });

  test('moves a lead with the mouse', async ({ page }) => {
    await addLead(page, 'Vingt souris');
    const from = (await column(page, 'Nouveau').getByRole('article').first().boundingBox())!;
    const to = (await column(page, 'Gagné').boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 30);
    await page.mouse.down();
    await page.mouse.move(to.x + 100, to.y + 60, { steps: 12 });
    await page.mouse.up();
    await expect(column(page, 'Gagné').getByRole('article').first()).toContainText('Vingt souris');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps lost leads apart and brings one back', async ({ page }) => {
    await addLead(page, 'Onduleurs');
    await expect(column(page, 'Perdu')).toHaveCount(0);
    await page.getByRole('button', { name: 'Déplacer Onduleurs' }).click();
    await page.getByRole('menuitem', { name: 'Perdu' }).click();
    await page.getByRole('link', { name: '13 prospects perdus' }).click();
    await expect(page.getByRole('heading', { name: 'Prospects perdus' })).toBeVisible();
    await page.getByRole('button', { name: 'Reprendre avec Onduleurs' }).click();
    await expect(page.getByRole('rowheader', { name: 'Onduleurs' })).toHaveCount(0);
    await page.locator('#content').getByRole('link', { name: 'Prospects', exact: true }).click();
    await expect(column(page, 'Nouveau').getByRole('article').first()).toContainText('Onduleurs');
  });

  test('edits then deletes a lead', async ({ page }) => {
    await addLead(page, 'Toners');
    await page.getByRole('button', { name: 'Toners', exact: true }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByLabel('Ce que le client veut').fill('Toners, 40 pièces');
    await drawer.getByLabel('Étape').selectOption({ label: 'En discussion' });
    await drawer.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await column(page, 'En discussion').getByRole('button', { name: 'Toners, 40 pièces', exact: true }).click();
    await drawer.getByRole('button', { name: 'Supprimer' }).click();
    await drawer.getByRole('button', { name: 'Cliquez encore pour supprimer' }).click();
    await expect(drawer).toBeHidden();
    await expect(page.getByText('Toners, 40 pièces')).toHaveCount(0);
  });

  test('adds, finishes and reopens a task', async ({ page }) => {
    await page.goto('/tasks');
    await page.getByRole('button', { name: 'Nouvelle tâche' }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByLabel('Que faut-il faire').fill('Appeler le transporteur');
    await drawer.getByLabel('À faire le').fill('2020-01-15');
    await drawer.getByRole('button', { name: 'Urgente' }).click();
    await drawer.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    const row = (group: string) => column(page, group).getByRole('listitem').filter({ hasText: 'Appeler le transporteur' });
    await expect(row('En retard')).toContainText('Urgente');
    await expect(row('En retard')).toContainText(/15\sjanv\.\s2020/);
    await row('En retard').getByRole('checkbox').click();
    await expect(row('Terminées').getByRole('checkbox')).toBeChecked();
    await page.reload();
    await row('Terminées').getByRole('checkbox').click();
    await expect(row('En retard')).toBeVisible();
    await row('En retard').getByRole('button', { name: /Appeler le transporteur/ }).click();
    await expect(drawer.getByLabel('À faire le')).toHaveValue('2020-01-15');
  });

  test('notes an activity, plans another and finishes it', async ({ page }) => {
    await page.goto('/activities');
    const note = async (subject: string, when?: string) => {
      await page.getByRole('button', { name: 'Noter une activité' }).click();
      const drawer = page.getByRole('dialog');
      await drawer.getByLabel('Objet').fill(subject);
      if (when) await drawer.getByLabel('Quand').fill(when);
      await drawer.getByRole('button', { name: 'Enregistrer', exact: true }).click();
      await expect(drawer).toBeHidden();
    };
    await note('A demandé le prix d’une imprimante');
    await expect(column(page, 'Historique').getByRole('listitem').first()).toContainText('A demandé le prix d’une imprimante');
    await note('Visite du dépôt', '2099-01-01T10:00');
    const planned = column(page, 'Prévu');
    await planned.getByRole('button', { name: 'Afficher plus' }).click();
    await planned.getByRole('button', { name: 'Afficher plus' }).click();
    await planned.getByRole('button', { name: 'Afficher plus' }).click();
    await planned.getByRole('checkbox', { name: /Visite du dépôt/ }).click();
    await expect(column(page, 'Historique').getByRole('listitem').first()).toContainText('Visite du dépôt');
  });

  test('fits a phone without scrolling the page sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/pipeline', '/pipeline?view=lost', '/tasks', '/activities']) {
      await page.goto(path);
      await expect(page.locator('#content h1')).toBeVisible();
      expect(await page.evaluate(() => document.querySelector('main')!.scrollWidth - document.querySelector('main')!.clientWidth)).toBe(0);
    }
  });
});
