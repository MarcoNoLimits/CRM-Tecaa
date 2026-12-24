import { expect, type Page, test } from '@playwright/test';

/** What the demo holds right now, read from the browser. */
const demo = (page: Page) =>
  page.evaluate(() => {
    const store = [sessionStorage, localStorage].find((s) => Object.keys(s).some((k) => k.startsWith('crm-demo-data')));
    const key = Object.keys(store ?? {}).find((k) => k.startsWith('crm-demo-data')) ?? '';
    const data = JSON.parse(store?.getItem(key) ?? '{}');
    const stages = [...data.pipeline_stages].sort((a, b) => a.position - b.position);
    return {
      phone: data.products.find((p: { has_serials: boolean }) => p.has_serials) as { id: string; stock: number },
      stages: stages.map((stage) => stage.id as string),
      deals: data.deals as Array<{ id: string; stage_id: string }>,
      serials: data.serials as Array<{ product_id: string; document_id: string | null }>,
    };
  });

/** Steps that cross from one screen to another. */
test.describe('Liens entre les écrans', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('retire un téléphone avec son numéro de série', async ({ page }) => {
    const { phone } = await demo(page);
    await page.goto(`/products/${phone.id}`);
    await page.getByText('Retirer', { exact: true }).click();
    await page.getByRole('checkbox').first().click();
    await page.getByRole('button', { name: 'Mettre à jour le stock' }).click();
    await expect(page.getByText('Le stock est à jour')).toBeVisible();
    const after = await demo(page);
    expect(after.phone.stock).toBe(phone.stock - 1);
    expect(after.serials.filter((s) => s.product_id === phone.id && !s.document_id)).toHaveLength(after.phone.stock);
  });

  test('un devis fait avancer son prospect', async ({ page }) => {
    const { deals, stages } = await demo(page);
    const lead = deals.find((deal) => deal.stage_id === stages[0]);
    await page.goto(`/documents/new?type=quote&deal=${lead?.id}`);
    await page.getByRole('button', { name: 'Créer le devis' }).click();
    await expect(page.getByText('Voir le document')).toBeVisible();
    await expect.poll(async () => (await demo(page)).deals.find((deal) => deal.id === lead?.id)?.stage_id).toBe(stages[2]);
  });
});
