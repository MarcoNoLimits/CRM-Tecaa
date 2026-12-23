import { expect, test, type Page } from '@playwright/test';

const PATHS: Record<string, string> = { Customers: 'contacts' };
const open = async (page: Page, name: string) => {
  await page.goto(`/${PATHS[name] ?? name.toLowerCase()}`);
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
};

test.describe('Demo', () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.url().includes('supabase.co')) errors.push(`called the real database: ${request.url()}`);
    });
    (page as Page & { problems?: string[] }).problems = errors;
    await page.goto('/demo');
    await expect(page.getByText('This is a demo with sample data')).toBeVisible();
  });
  test.afterEach(async ({ page }) => {
    expect((page as Page & { problems?: string[] }).problems).toEqual([]);
  });

  test('creates, edits and deletes a customer', async ({ page }) => {
    await open(page, 'Customers');
    await expect(page.getByText('240 customers')).toBeVisible();
    await page.getByRole('button', { name: 'New Customer' }).click();
    await page.getByPlaceholder('Sarah', { exact: true }).fill('Zuleica');
    await page.getByPlaceholder('Connor').fill('Teste');
    await page.getByRole('button', { name: 'Create Customer' }).click();
    await expect(page.getByText('241 customers')).toBeVisible();
    await page.getByPlaceholder('Search customers…').fill('Zuleica');
    await page.getByText('Zuleica Teste').click();
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByPlaceholder('Connor').fill('Changed');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByRole('heading', { name: 'Zuleica Changed' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Zuleica Changed' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Click again to delete' }).click();
    await expect(page.getByText('240 customers')).toBeVisible();
  });

  test('bulk-deletes selected customers', async ({ page }) => {
    await open(page, 'Customers');
    await page.getByRole('checkbox').nth(1).check();
    await page.getByRole('checkbox').nth(2).check();
    await expect(page.getByText('2 selected')).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Click again to delete' }).click();
    await expect(page.getByText('238 customers')).toBeVisible();
  });

  test('edits and deletes a company', async ({ page }) => {
    await open(page, 'Companies');
    await page.getByText('Azalaï Payments').click();
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByPlaceholder('Acme Corp').fill('Renamed Payments');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByRole('heading', { name: 'Renamed Payments' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Click again to delete' }).click();
    await expect(page.getByText('47 companies')).toBeVisible();
  });

  test('drags a lead to an empty stage and closes it by dropping on won', async ({ page }) => {
    await page.setViewportSize({ width: 2600, height: 1000 });
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Pipeline' }).click();
    await page.getByPlaceholder('Stage name…').fill('Empty stage');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Move Empty stage up' }).click();
    await page.getByRole('link', { name: 'Leads' }).click();
    const column = (name: string) => page.getByTestId(`stage-${name}`);
    const drag = async (from: string, to: string) => {
      const card = column(from).getByRole('button').first();
      const a = (await card.boundingBox())!;
      const b = (await column(to).boundingBox())!;
      await page.mouse.move(a.x + 60, a.y + 15);
      await page.mouse.down();
      await page.mouse.move(b.x + 100, b.y + 90, { steps: 15 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      await page.waitForTimeout(300);
    };
    await expect(column('Empty stage').getByText('No leads')).toBeVisible();
    await drag('New', 'Empty stage');
    await expect(column('Empty stage').getByRole('button')).toHaveCount(1);
    await expect(column('New').getByRole('button')).toHaveCount(25);
    await drag('Empty stage', 'Won');
    await expect(column('Won').getByRole('button')).toHaveCount(25);
    await column('Won').getByRole('button').first().scrollIntoViewIfNeeded();
    await drag('Interested', 'Empty stage');
    await page.getByRole('link', { name: 'Dashboard' }).click();
    // 86 open deals at the start, one of them now won.
    await expect(page.getByRole('button', { name: /^85 open/ })).toBeVisible();
    await page.getByRole('link', { name: 'Leads' }).click();
    await column('Empty stage').getByRole('button').click();
    await expect(page.getByRole('heading', { name: 'Edit Lead' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  test('edits, completes and deletes tasks and activities', async ({ page }) => {
    await open(page, 'Tasks');
    await expect(page.getByText('140 tasks')).toBeVisible();
    await page.getByRole('row').nth(1).getByRole('cell').nth(1).click();
    await expect(page.getByRole('heading', { name: 'Edit Task' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Click again to delete' }).click();
    await expect(page.getByText('139 tasks')).toBeVisible();
    await page.getByRole('button', { name: 'Board view' }).click();
    await expect(page.getByText('In progress', { exact: true }).first()).toBeVisible();

    await open(page, 'Activities');
    await expect(page.getByText('420 activities')).toBeVisible();
    await page.getByRole('button', { name: 'Mark done' }).first().click();
    await expect(page.getByText('420 activities')).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).first().click();
    await page.getByRole('button', { name: 'Click again to delete' }).click();
    await expect(page.getByText('419 activities')).toBeVisible();
  });

  test('finds a lead with the command palette, resets and leaves', async ({ page }) => {
    await page.keyboard.press('Control+k');
    await page.getByPlaceholder(/Search customers, companies/).fill('solar kit');
    await page.getByRole('dialog').getByText(/Solar kit for/).first().click();
    await expect(page.getByRole('heading', { name: 'Edit Lead' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Start over' }).click();
    await expect(page.getByText('Sold today')).toBeVisible();
    await page.getByRole('button', { name: 'Leave demo' }).click();
    await expect(page).toHaveURL(/login/);
  });
});
