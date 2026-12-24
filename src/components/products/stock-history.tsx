import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStockMovements } from '../../hooks/use-shop';
import { shortDate } from '../../lib/dates';
import { documentNumber, quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import type { StockMovement, StockMovementWithLinks } from '../../types/schema';
import { Button, EmptyState, Message, Section, Skeleton, TableBox } from '../ui';

const PAGE = 10;

const NAMES: Record<StockMovement['reason'], string> = {
  sale: 'Sale',
  refund: 'Returned',
  restock: 'Added',
  correction: 'Count corrected',
  removal: 'Taken out',
  count: 'Counted',
  delivery: 'Delivery',
  import: 'Imported',
};

/** Every movement of a product's stock, newest first, with what was left after it. */
export function StockHistory({ productId }: { productId: string }) {
  const [limit, setLimit] = useState(PAGE);
  const { data, isError, refetch } = useStockMovements(productId, limit);
  // Keeps the rows on screen while more of them load.
  const last = useRef(data);
  if (data) last.current = data;
  const movements = last.current;

  return (
    <Section title={t('Stock history')}>
      {isError && !movements ? (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the stock history. Check your connection.")}
          <Button variant="secondary" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      ) : !movements ? (
        <Skeleton className="h-64" />
      ) : movements.length === 0 ? (
        <EmptyState title={t('Nothing has moved yet.')} description={t('Sales, deliveries and counts will appear here.')} />
      ) : (
        <>
          <TableBox label={t('Stock history')} minWidth={560}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="w-[40%]">
                    {t('Operation')}
                  </th>
                  <th scope="col">{t('Date')}</th>
                  <th scope="col" className="num">
                    {t('Quantity')}
                  </th>
                  <th scope="col" className="num">
                    {t('Left')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <MovementRow key={movement.id} movement={movement} />
                ))}
              </tbody>
            </table>
          </TableBox>
          {movements.length >= limit && (
            <Button variant="secondary" className="self-start" onClick={() => setLimit(limit + PAGE)}>
              {t('Show more')}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

function MovementRow({ movement }: { movement: StockMovementWithLinks }) {
  const { documents: doc, deliveries: delivery, note } = movement;
  const change = Number(movement.change);
  const name = t(NAMES[movement.reason]);
  const link = doc
    ? { to: `/documents/${doc.id}`, text: `${name} ${documentNumber(doc)}`, detail: doc.customer_name || t('Walk-in customer') }
    : delivery
      ? {
          to: `/restock?delivery=${delivery.id}`,
          text: `${name} ${delivery.year}/${String(delivery.number).padStart(4, '0')}`,
          detail: delivery.supplier_name || t('No supplier chosen'),
        }
      : null;

  return (
    <tr>
      <th scope="row">
        {link ? (
          <Link to={link.to} className="-my-3 inline-block py-3 text-text-primary underline underline-offset-2 hover:text-accent">
            {link.text}
          </Link>
        ) : (
          name
        )}
        <div className="break-words font-normal text-text-tertiary">{link?.detail ?? note ?? t('No reason given')}</div>
      </th>
      <td className="whitespace-nowrap">{shortDate(movement.created_at)}</td>
      <td className={`num type-mono ${change > 0 ? 'text-success' : ''}`}>
        {change > 0 ? '+' : change < 0 ? '−' : ''}
        {quantity(Math.abs(change))}
      </td>
      <td className="num type-mono">{movement.stock_after === null ? '' : quantity(Number(movement.stock_after))}</td>
    </tr>
  );
}
