import { useEffect, useRef } from 'react';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { LineReading } from '../../lib/restock';
import type { Product } from '../../types/schema';
import { Button, Message, TableBox, WithPanel } from '../ui';

export interface DoneDelivery {
  /** As they were just before saving. */
  rows: Array<{ product: Product; reading: LineReading }>;
  total: number;
  paid: boolean;
  supplier: string | null;
}

/** What the delivery changed. The stock is read again from the shop, not worked out here. */
export function Done({ delivery, products, onAgain }: { delivery: DoneDelivery; products: Product[]; onAgain: () => void }) {
  const { rows, total, paid, supplier } = delivery;
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => again.current?.focus(), []);

  const panel = (
    <>
      <Message tone="success">
        <p className="font-semibold">{t('{count} product added to the stock|{count} products added to the stock', { count: rows.length })}</p>
        {!paid && supplier && <p>{t('You owe {amount} to {name}.', { amount: money(total), name: supplier })}</p>}
      </Message>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="type-label">{t('Total')}</span>
        <span className="type-title whitespace-nowrap">{money(total)}</span>
      </div>
      <Button ref={again} variant="secondary" onClick={onAgain}>
        {t('Add another delivery')}
      </Button>
    </>
  );

  return (
    <WithPanel panel={panel} panelLabel={t('Delivery saved')}>
      <TableBox label={t('What changed')} minWidth={560}>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">{t('Product')}</th>
              <th scope="col" className="num">
                {t('Added')}
              </th>
              <th scope="col" className="num">
                {t('In stock')}
              </th>
              <th scope="col" className="num">
                {t('Buying price')}
              </th>
              <th scope="col" className="num">
                {t('Selling price')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ product, reading }) => (
              <tr key={product.id}>
                <th scope="row">{product.name}</th>
                <td className="num type-mono">+{quantity(reading.quantity)}</td>
                <td className="num type-mono">{quantity(Number(products.find((now) => now.id === product.id)?.stock ?? reading.stockAfter))}</td>
                <Price now={reading.cost} before={reading.lastCost} />
                <Price now={reading.price} before={reading.oldPrice} />
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
    </WithPanel>
  );
}

function Price({ now, before }: { now: number | null; before: number | null }) {
  return (
    <td className="num type-mono">
      {money(now)}
      {before !== null && <span className="block text-text-tertiary">{t('before: {amount}', { amount: money(before) })}</span>}
    </td>
  );
}
