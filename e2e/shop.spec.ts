import { expect, test, type Page } from '@playwright/test';

const FCFA = /\s/g;
const digits = async (page: Page, text: RegExp) => (await page.getByText(text).first().innerText()).replace(FCFA, '');

test.describe('Shop', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({ json: { product: { product_name: 'Tea biscuits', brands: 'Kora', quantity: '200 g' } } }),
    );
    await page.goto('/demo');
    await expect(page.getByText('Sold today')).toBeVisible();
  });

  test('adds products one after another by scanning', async ({ page }) => {
    await page.goto('/products');
    await page.getByRole('button', { name: 'Scan products' }).click();
    await page.getByPlaceholder('Or type the code').fill('6001234567890');
    await page.getByRole('button', { name: 'Use this code' }).click();
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Kora Tea biscuits 200 g');
    await page.getByLabel('Selling price').fill('650');
    await page.getByRole('button', { name: 'Save and scan the next one' }).click();
    await expect(page.getByRole('dialog', { name: 'Scan a barcode' })).toBeVisible();
    // Scanning it again opens the product that now exists.
    await page.getByPlaceholder('Or type the code').fill('6001234567890');
    await page.getByRole('button', { name: 'Use this code' }).click();
    await expect(page.getByLabel('Selling price')).toHaveValue(/650/);
    await expect(page.getByText('Update the stock')).toBeVisible();
  });

  test('makes a quote, invoices it, takes the payment and cancels it', async ({ page }) => {
    await page.goto('/documents/new?type=quote');
    await page.getByPlaceholder(/Customer|customer|name/).first().fill('Aminata');
    await page.getByRole('button', { name: /^Aminata/ }).first().click();
    await page.getByLabel('Product or service').fill('Rice 25 kg');
    await page.getByLabel('Quantity').fill('2');
    await page.getByRole('button', { name: 'Add a line' }).click();
    await page.getByLabel('Product or service').nth(1).fill('Delivery');
    await page.getByLabel('Unit price').nth(1).fill('5000');
    await page.getByRole('button', { name: 'Create quote' }).click();
    await expect(page.getByRole('heading', { name: /^Quote QT/ })).toBeVisible();
    expect(await digits(page, /35.000/)).toContain('35');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PDF' }).click();
    expect((await download).suggestedFilename()).toMatch(/^Quote-QT-\d{4}-\d{4}\.pdf$/);

    await page.getByRole('button', { name: 'Turn into an invoice' }).click();
    await page.getByRole('button', { name: 'Create invoice' }).click();
    await expect(page.getByRole('heading', { name: /^Invoice INV/ })).toBeVisible();
    await page.getByRole('button', { name: 'Record payment' }).click();
    await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Payments' })).toBeVisible();

    await page.getByRole('button', { name: 'Cancel this invoice' }).click();
    await page.getByPlaceholder('Reason').fill('Wrong customer');
    await page.getByRole('button', { name: 'Create the credit note' }).click();
    await expect(page.getByRole('heading', { name: /^Credit note CN/ })).toBeVisible();
    await expect(page.getByText('Wrong customer')).toBeVisible();
  });

  test('turns a lead into a quote', async ({ page }) => {
    await page.goto('/pipeline');
    await page.getByTestId('stage-New').getByRole('button').first().click();
    await page.getByRole('button', { name: 'Make a quote' }).click();
    await expect(page.getByLabel('Product or service')).not.toHaveValue('');
    await page.getByRole('button', { name: 'Create quote' }).click();
    await expect(page.getByRole('heading', { name: /^Quote QT/ })).toBeVisible();
  });

  test('sells at the till', async ({ page }) => {
    await page.goto('/till');
    await page.getByRole('button', { name: /^Sugar 1 kg/ }).click();
    await page.getByRole('button', { name: /^Take payment/ }).click();
    await page.getByRole('button', { name: 'Confirm the sale' }).click();
    await expect(page.getByText('Sale saved')).toBeVisible();
  });

  test('works in French on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.setItem('crm-language', 'fr'));
    for (const path of ['/dashboard', '/till', '/documents', '/documents/new', '/products', '/contacts', '/pipeline', '/tasks', '/settings']) {
      await page.goto(path);
      await expect(page.getByRole('link', { name: 'Caisse' }).last()).toBeVisible();
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(() => {
        const main = document.querySelector('main')!;
        return Math.max(document.documentElement.scrollWidth - window.innerWidth, main.scrollWidth - main.clientWidth);
      });
      expect(overflow, `${path} is wider than the phone`).toBeLessThanOrEqual(0);
    }
  });
});
