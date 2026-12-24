import { Fragment, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useDeliveries, useDelivery, usePayDelivery } from '../../hooks/use-shop';
import { relativeDay } from '../../lib/dates';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DeliveryWithItems } from '../../types/schema';
import { Button, Message, Section, Segmented, Skeleton, TableBox, Tag } from '../ui';

const PAGE = 10;

const buttonId = (delivery: string) => `delivery-button-${delivery}`;

/** What suppliers brought lately, and what is still to pay them. `ready` once the form above has its final height. */
export function Deliveries({ ready }: { ready: boolean }) {
  const { data, isPending, isError, refetch } = useDeliveries(200);
  const pay = usePayDelivery();
  const [show, setShow] = useState<'all' | 'unpaid'>('all');
  const [shown, setShown] = useState(PAGE);

  const unpaid = (data ?? []).filter((delivery) => !delivery.paid);
  const listed = show === 'unpaid' ? unpaid : (data ?? []);
  const rows = listed.slice(0, shown);

  // /restock?delivery=ID opens that delivery, after the first ones when it is older.
  const wantedId = useSearchParams()[0].get('delivery');
  const inList = data?.find(({ id }) => id === wantedId);
  const lookup = useDelivery(data && !inList ? wantedId : null);
  const wanted = inList ?? lookup.data;
  if (wanted && show === 'all' && !rows.some(({ id }) => id === wanted.id)) rows.push(wanted);
  const found = ready && wanted ? wanted.id : null;
  useEffect(() => {
    const button = found && document.getElementById(buttonId(found));
    if (!button) return;
    button.scrollIntoView({ block: 'center' });
    button.focus({ preventScroll: true });
  }, [found]);

  const owed = unpaid.reduce((sum, delivery) => sum + Number(delivery.total), 0);

  return (
    <Section title={t('Latest deliveries')}>
      {isError && (
        <Message tone="error" className="flex flex-col items-start gap-3">
          {t("Couldn't load the deliveries. Check your connection.")}
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      )}
      {isPending && <Skeleton className="h-40" />}
      {lookup.isError && <Message tone="error">{t("Couldn't load the deliveries. Check your connection.")}</Message>}
      {lookup.data === null && <Message tone="error">{t('Delivery not found')}</Message>}
      {data?.length === 0 && <p className="text-text-tertiary">{t('Your deliveries will appear here once you have added one to the stock.')}</p>}
      {data && data.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <Segmented
              label={t('Deliveries to show')}
              className="w-full max-w-sm"
              columns={2}
              options={[
                { value: 'all', label: t('All deliveries') },
                { value: 'unpaid', label: t('Unpaid ({count})', { count: unpaid.length }) },
              ]}
              value={show}
              onChange={(value) => {
                setShow(value);
                setShown(PAGE);
              }}
            />
            {owed > 0 && (
              <p>
                {t('You owe your suppliers')} <strong className="whitespace-nowrap font-semibold">{money(owed)}</strong>
              </p>
            )}
          </div>
          {pay.isError && <Message tone="error">{errorText(pay.error)}</Message>}
          {listed.length === 0 ? (
            <p className="text-text-tertiary">{t('All your suppliers are paid.')}</p>
          ) : (
            <TableBox label={t('Latest deliveries')} minWidth={760}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t('Supplier')}</th>
                    <th scope="col">{t('Date')}</th>
                    <th scope="col">{t('Supplier’s invoice')}</th>
                    <th scope="col" className="num">
                      {t('Total')}
                    </th>
                    <th scope="col">{t('Payment')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((delivery) => (
                    <DeliveryRows
                      key={delivery.id}
                      delivery={delivery}
                      startOpen={delivery.id === wantedId}
                      paying={pay.isPending && pay.variables === delivery.id}
                      disabled={pay.isPending}
                      onPay={() => pay.mutate(delivery.id)}
                    />
                  ))}
                </tbody>
              </table>
            </TableBox>
          )}
          {listed.length > shown && (
            <Button variant="secondary" className="self-start" onClick={() => setShown(shown + PAGE)}>
              {t('Show more')}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

interface DeliveryRowsProps {
  delivery: DeliveryWithItems;
  startOpen: boolean;
  paying: boolean;
  disabled: boolean;
  onPay: () => void;
}

function DeliveryRows({ delivery, startOpen, paying, disabled, onPay }: DeliveryRowsProps) {
  const [open, setOpen] = useState(startOpen);
  const linesId = `delivery-${delivery.id}`;
  const items = [...delivery.delivery_items].sort((a, b) => a.position - b.position);
  return (
    <Fragment>
      <tr>
        <th scope="row" className="!py-2">
          <button
            type="button"
            id={buttonId(delivery.id)}
            aria-expanded={open}
            aria-controls={open ? linesId : undefined}
            onClick={() => setOpen(!open)}
            className="-ml-2 flex min-h-11 items-center gap-2 px-2 text-left font-semibold hover:bg-bg-hover"
          >
            <ChevronDown size={20} strokeWidth={1.5} className={cn('shrink-0', !open && '-rotate-90')} aria-hidden />
            <span>
              {delivery.supplier_name ?? t('No supplier')}
              <span className="block font-normal text-text-tertiary">
                {t('{count} product|{count} products', { count: items.length })}
              </span>
            </span>
          </button>
        </th>
        <td className="whitespace-nowrap">{relativeDay(delivery.created_at)}</td>
        <td className="type-mono">{delivery.supplier_invoice}</td>
        <td className="num type-mono">{money(delivery.total)}</td>
        <td className="!py-2">{delivery.paid ? <Tag tone="green">{t('Paid')}</Tag> : <PayButton paying={paying} disabled={disabled} onPay={onPay} />}</td>
      </tr>
      {open && (
        <tr id={linesId}>
          <td colSpan={5} className="bg-bg-panel">
            <ul className="flex flex-col gap-2 pl-5">
              {items.map((item) => (
                <li key={item.id} className="flex flex-wrap gap-x-4">
                  <span>
                    {quantity(Number(item.quantity))} × {item.name}
                  </span>
                  <span className="text-text-tertiary">
                    {t('Bought at {cost}, sold at {price}', { cost: money(item.unit_cost), price: money(item.unit_price) })}
                  </span>
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/** Paying cannot be undone, so it takes a second click. Leaving the button, or Escape, cancels. */
function PayButton({ paying, disabled, onPay }: Pick<DeliveryRowsProps, 'paying' | 'disabled' | 'onPay'>) {
  const [armed, setArmed] = useState(false);

  return (
    <span className="flex items-center gap-3">
      <Tag tone="amber">{t('To pay')}</Tag>
      <Button
        variant="secondary"
        size="sm"
        className="whitespace-nowrap"
        isLoading={paying}
        disabled={disabled}
        onClick={(e) => {
          if (armed) onPay();
          else e.currentTarget.focus();
          setArmed(!armed);
        }}
        onBlur={() => setArmed(false)}
        onKeyDown={(e) => e.key === 'Escape' && setArmed(false)}
      >
        {armed ? t('Click again to confirm') : t('Mark as paid')}
      </Button>
    </span>
  );
}
