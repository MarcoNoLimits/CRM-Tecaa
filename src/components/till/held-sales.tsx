import { Pause } from 'lucide-react';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { useOrg } from '../../hooks/use-shop';
import { fillLines, type HeldSale, priceSale } from '../../lib/cart';
import { timeOf } from '../../lib/dates';
import { amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import { usualDiscount } from '../../lib/new-document';
import type { Product } from '../../types/schema';
import { heldName } from './sale-edits';
import type { CurrentSale } from './use-sale';

/** The sales put aside while someone else is served. */
export function HeldSales({ current, products }: { current: CurrentSale; products: Product[] }) {
  if (current.held.length === 0) return null;
  return (
    <section aria-labelledby="held-sales">
      <h2 id="held-sales" className="type-label border-b border-border-strong pb-2">
        {t('On hold')}
      </h2>
      <ul>
        {current.held.map((sale) => (
          <HeldRow key={sale.id} sale={sale} products={products} disabled={current.saving} onResume={() => current.resume(sale.id)} />
        ))}
      </ul>
    </section>
  );
}

function HeldRow({ sale, products, disabled, onResume }: { sale: HeldSale; products: Product[]; disabled: boolean; onResume: () => void }) {
  const { data: org } = useOrg();
  const contact = useContact(sale.customer?.contactId ?? '');
  const company = useCompany(sale.customer?.companyId ?? '');
  const lines = fillLines(sale.lines, products);
  const { total } = priceSale(sale, lines, usualDiscount(contact.data, company.data), org?.currency);
  // Without the customer's usual discount the total would be wrong: better none for a moment.
  const known = org && !contact.isLoading && !company.isLoading;
  return (
    <li className="border-b">
      <button
        type="button"
        disabled={disabled}
        onClick={onResume}
        className="flex min-h-14 w-full items-center gap-4 py-2 text-left hover:bg-bg-panel disabled:cursor-not-allowed"
      >
        <Pause size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block break-words">
            {heldName(
              sale.customer?.name,
              lines.map((line) => line.name),
            )}
          </span>
          <span className="type-small block text-text-tertiary">{t('Since {time}', { time: timeOf(new Date(sale.heldAt)) })}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-4">
          <span className="whitespace-nowrap font-mono">{known && amount(total)}</span>
          <span className="font-semibold text-accent">{t('Resume')}</span>
        </span>
      </button>
    </li>
  );
}
