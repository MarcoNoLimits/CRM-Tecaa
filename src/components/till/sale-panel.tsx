import { addDays } from 'date-fns';
import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { FullLine, SaleCustomer } from '../../lib/cart';
import { dayKey } from '../../lib/dates';
import { formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { errors } from '../../lib/locales/fr/errors';
import type { Product } from '../../types/schema';
import { AmountInput } from '../shop/amount-input';
import { CustomerPicker } from '../shop/customer-picker';
import { PaymentMethods } from '../shop/payment-methods';
import { dueStatus } from '../shop/status';
import { AmountUnitInput, Button, ConfirmButton, Field, Message, QuantityStepper } from '../ui';
import { SerialFields } from './serial-fields';
import type { CurrentSale } from './use-sale';

interface SalePanelProps {
  current: CurrentSale;
  /** Returns the quantity kept, which is less than asked when the stock is short. */
  onQuantity: (product: Product, wanted: number) => number;
  onCharge: () => void;
}

export function SalePanel({ current, onQuantity, onCharge }: SalePanelProps) {
  const { sale, lines, price, change } = current;
  const id = useId();
  const empty = lines.length === 0;
  return (
    <>
      {/* On a computer this part scrolls when the sale is long, and the button below stays in reach. */}
      <div className="flex flex-col gap-5 lg:min-h-0 lg:overflow-y-auto lg:px-6 lg:pt-6 [&>*]:shrink-0">
        <Field label={t('Customer')}>
          <CustomerPicker value={sale.customer} onChange={(customer) => change({ customer })} />
        </Field>
        {empty ? (
          <p className="border-t pt-6 text-text-tertiary">{t('Tap a product to start the sale.')}</p>
        ) : (
          <div>
            <ul>
              {lines.map((line) => (
                <SaleRow
                  key={line.productId}
                  line={line}
                  onQuantity={(wanted) => onQuantity(line.product, wanted)}
                  onSerials={(serials) => change({ lines: sale.lines.map((l) => (l.productId === line.productId ? { ...l, serials } : l)) })}
                />
              ))}
            </ul>
            <Row label={t('Discount')} htmlFor={`${id}-discount`} detail={price.discount > 0 && `−\u00a0${money(price.discount)}`}>
              <AmountUnitInput
                id={`${id}-discount`}
                aria-invalid={price.error ? true : undefined}
                value={sale.discount ?? (price.discountValue > 0 ? String(price.discountValue) : '')}
                // An emptied field goes back to the usual discount of the customer chosen later.
                onChange={(discount) => change({ discount: discount || sale.customer ? discount : null, discountUnit: price.discountUnit })}
                unit={price.discountUnit}
                onUnitChange={(discountUnit) => change({ discount: sale.discount ?? (price.discountValue > 0 ? String(price.discountValue) : null), discountUnit })}
              />
            </Row>
          </div>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-text-primary pt-4">
          <span className="font-semibold">{t('Total')}</span>
          <span className="type-title">{money(price.total)}</span>
        </div>
        <div className="flex flex-col gap-3">
          <PaymentMethods credit value={sale.method} onChange={(method) => change({ method })} />
          {sale.method === 'credit' && !current.problem && (
            <p className="type-small text-text-tertiary">
              {sale.customer ? dueStatus(dayKey(addDays(new Date(), current.creditDays))).text : t('Choose who will pay later.')}
            </p>
          )}
          {sale.method === 'cash' && !empty && (
            <Row
              label={t('Amount received')}
              htmlFor={`${id}-received`}
              detail={price.missing > 0 && t('{amount} is missing', { amount: money(price.missing) })}
            >
              <AmountInput
                id={`${id}-received`}
                value={sale.received}
                onChange={(received) => change({ received })}
                aria-invalid={price.missing > 0 || undefined}
              />
            </Row>
          )}
          {price.change > 0 && (
            <div role="status" className="flex justify-between gap-3 font-semibold">
              <span>{t('Change to give back')}</span>
              <span>{money(price.change)}</span>
            </div>
          )}
        </div>
        {current.problem && <Alert key={current.problem}>{t(current.problem)}</Alert>}
        {current.error && <SaleError error={current.error} customer={sale.customer} />}
        {current.offline && <Message tone="warning">{t('No connection. The sale will be saved as soon as it is back.')}</Message>}
        {!empty && (
          <ConfirmButton
            label={t('Empty the sale')}
            confirmLabel={t('Click again to confirm')}
            disabled={current.saving}
            onConfirm={current.empty}
            className="-my-2 self-start border-transparent px-0 text-sm"
          />
        )}
      </div>
      <div className="lg:px-6 lg:pb-6">
        <ChargeButton current={current} onCharge={onCharge} />
      </div>
    </>
  );
}

export function ChargeButton({ current, onCharge }: { current: CurrentSale; onCharge: () => void }) {
  return (
    <Button size="lg" className="w-full" disabled={current.lines.length === 0 || current.waiting} isLoading={current.saving} onClick={onCharge}>
      {current.sale.method === 'credit' ? t('Save as credit') : t('Charge {amount}', { amount: money(current.price.total) })}
    </Button>
  );
}

function Row({ label, htmlFor, detail, children }: { label: string; htmlFor: string; detail?: string | false; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="type-small block">
          {label}
        </label>
        {detail && <span className="type-small block text-text-tertiary">{detail}</span>}
      </div>
      <div className="w-44 shrink-0">{children}</div>
    </div>
  );
}

interface SaleRowProps {
  line: FullLine;
  onQuantity: (wanted: number) => number;
  onSerials: (serials: string[]) => void;
}

function SaleRow({ line, onQuantity, onSerials }: SaleRowProps) {
  const { product, quantity } = line;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-3">
      <div className="min-w-0 flex-[1_1_100px]">
        <p className="break-words font-semibold">{product.name}</p>
        <p className="type-mono">{formatNumber(quantity * Number(product.price), 2)}</p>
      </div>
      <QuantityStepper
        name={product.name}
        value={quantity}
        onChange={onQuantity}
        />
      {product.has_serials && <SerialFields line={line} onChange={onSerials} />}
    </li>
  );
}

/** Comes into view by itself: on a phone the button pressed can be far from it. */
function Alert({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which is not a clean-up function.
    box.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <div ref={box}>
      <Message tone="error">{children}</Message>
    </div>
  );
}

function SaleError({ error, customer }: { error: Error; customer: SaleCustomer | null }) {
  if (error.message === 'This goes over the credit limit') {
    const page = customer?.contactId ? `/contacts/${customer.contactId}` : `/companies/${customer?.companyId}`;
    return (
      <Alert>
        <p className="font-semibold">{t('This goes over the credit limit')}</p>
        <p>{t('Take the payment now, or raise the limit on the customer’s page.')}</p>
        <Link to={page} className="inline-block py-2.5 text-error underline underline-offset-2 hover:text-text-primary">
          {t('Open the customer’s page')}
        </Link>
      </Alert>
    );
  }
  return (
    <Alert>
      {error.message in errors
        ? t('The sale was not saved: {reason}', { reason: t(error.message) })
        : t('Nothing was saved. Check your connection and try again: the sale will not be counted twice.')}
    </Alert>
  );
}
