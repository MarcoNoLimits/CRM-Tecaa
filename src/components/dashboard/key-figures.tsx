import { useDebts, useProducts, useShopSummary } from '../../hooks/use-shop';
import { dayKey } from '../../lib/dates';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { stockLevel } from '../shop/status';
import { Skeleton, StatRow } from '../ui';
import { toReorder } from './reorder';

/** Each figure's error is explained in the section below it, so here it is only a dash. */
const waiting = (isError: boolean) => (isError ? '–' : <Skeleton className="h-10 w-40 max-w-full" />);

export function KeyFigures() {
  const summary = useShopSummary(7);
  const debts = useDebts(dayKey());
  const products = useProducts();
  const today = summary.data?.days.at(-1);
  const reorder = toReorder(products.data ?? []);
  const soldOut = reorder.filter((product) => stockLevel(product) === 'out').length;
  return (
    <StatRow
      label={t('Key figures')}
      stats={[
        {
          main: true,
          label: t('Sold today'),
          value: today ? money(today.total) : waiting(summary.isError),
          detail: today && t('{count} sale|{count} sales', { count: today.sales }),
        },
        {
          label: t('To collect'),
          value: debts.data ? money(debts.data.owed) : waiting(debts.isError),
          detail: debts.data && t('{count} customer|{count} customers', { count: debts.data.customers.length }),
        },
        {
          label: t('To reorder'),
          value: products.data
            ? t('{count} product|{count} products', { count: reorder.length })
            : waiting(products.isError),
          detail: soldOut > 0 && t('Including {count} out of stock|Including {count} out of stock', { count: soldOut }),
        },
      ]}
    />
  );
}
