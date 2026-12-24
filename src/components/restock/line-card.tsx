import { useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { useSerials } from '../../hooks/use-shop';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type LineReading, type RestockLine, serialList } from '../../lib/restock';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { AmountInput } from '../shop/amount-input';
import { Scanner } from '../shop/scanner';
import { Button, Field, NumberInput, Textarea } from '../ui';

interface LineCardProps {
  product: Product;
  line: RestockLine;
  reading: LineReading;
  /** True once the person tried to save: what is missing turns red. */
  checked: boolean;
  onChange: (values: Partial<RestockLine>) => void;
  onRemove: () => void;
}

export const quantityFieldId = (productId: string) => `restock-quantity-${productId}`;

export function LineCard({ product, line, reading, checked, onChange, onRemove }: LineCardProps) {
  return (
    <section aria-label={product.name} className="flex flex-col gap-3 border px-4 pb-4 pt-4 sm:px-5">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <h2 className="type-label break-words">{product.name}</h2>
          <span className="type-mono text-text-tertiary">{product.reference}</span>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <p className="type-label whitespace-nowrap">{money(reading.total)}</p>
          <p className="type-small text-text-tertiary">
            {t('{before} in stock, then {after}', { before: quantity(reading.stock), after: quantity(reading.stockAfter) })}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="-mb-3 -mr-3 font-normal text-text-tertiary"
            aria-label={t('Remove {name}', { name: product.name })}
            onClick={onRemove}
          >
            {t('Remove')}
          </Button>
        </div>
      </div>
      {/* Leaving "55 000" for "55000" on focus drops the browser's selection, and typing would add to the old price. */}
      <div className="flex flex-wrap gap-x-4 gap-y-3">
        <Field quiet label={t('Quantity')} className="flex-[1_1_100px]" error={checked && reading.quantity <= 0 && t('Type the quantity received')}>
          <NumberInput id={quantityFieldId(product.id)} value={line.quantity} onChange={(value) => onChange({ quantity: value })} />
        </Field>
        <Field quiet label={t('Buying price per piece')} className="flex-[2_1_140px]" error={checked && reading.cost === null && t('Type the buying price')}>
          <AmountInput value={line.cost} onChange={(cost) => onChange({ cost })} />
        </Field>
        <Field quiet label={t('Selling price')} className="flex-[2_1_140px]" error={checked && reading.price === null && t('Type the selling price')}>
          <AmountInput value={line.price} onChange={(price) => onChange({ price })} />
        </Field>
      </div>
      {product.has_serials && <SerialsField product={product} line={line} reading={reading} checked={checked} onChange={onChange} />}
      <PriceNote reading={reading} />
    </section>
  );
}

function PriceNote({ reading: { profit, lastCost, oldPrice } }: { reading: LineReading }) {
  if (profit === null) return null;
  if (profit < 0) return <p className="type-small text-error">{t('You would lose {amount} per piece', { amount: money(-profit) })}</p>;
  const sentences = [
    lastCost !== null && t('Paid {amount} last time.', { amount: money(lastCost) }),
    oldPrice !== null && t('New selling price, before: {amount}.', { amount: money(oldPrice) }),
    t('You earn {amount} per piece', { amount: money(profit) }),
  ];
  return (
    <p className={cn('type-small', lastCost !== null || oldPrice !== null ? 'text-warning' : 'text-text-tertiary')}>
      {sentences.filter(Boolean).join(' ')}
    </p>
  );
}

function SerialsField({ product, line, reading, checked, onChange }: Omit<LineCardProps, 'onRemove'>) {
  const [scanning, setScanning] = useState(false);
  const { data: inShop } = useSerials(product.id);
  const { serials, repeatedSerial, missingSerials } = reading;
  const known = serials.find((serial) => inShop?.some((other) => other.serial === serial));

  const error =
    (repeatedSerial && t('{serial} is there twice', { serial: repeatedSerial })) ||
    (known && t('{serial} is already in stock', { serial: known })) ||
    (checked && missingSerials > 0 && t('{count} number is missing|{count} numbers are missing', { count: quantity(missingSerials) })) ||
    (checked && missingSerials < 0 && t('{count} number too many|{count} numbers too many', { count: quantity(-missingSerials) }));

  return (
    <div className="flex flex-col items-start gap-3">
      <Field
        quiet
        label={t('Serial numbers, one per line')}
        className="w-full"
        error={error}
        hint={t('{count} of {total} typed', { count: serials.length, total: quantity(reading.quantity) })}
      >
        <Textarea rows={3} autoComplete="off" spellCheck={false} className="font-mono" value={line.serials} onChange={(e) => onChange({ serials: e.target.value })} />
      </Field>
      <Button variant="secondary" size="sm" onClick={() => setScanning(true)}>
        <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
        {t('Scan a serial number')}
      </Button>
      {scanning && (
        <Scanner
          message={product.name}
          onClose={() => setScanning(false)}
          onCode={(code) => {
            setScanning(false);
            onChange({ serials: [...serialList(line.serials), code].join('\n') });
          }}
        />
      )}
    </div>
  );
}
