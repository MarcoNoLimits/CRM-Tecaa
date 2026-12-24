import { useId } from 'react';
import { useSerials } from '../../hooks/use-shop';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Line, type LineProblems, MAX_SERIALS, sellsAtLoss, toNumber } from '../../lib/new-document';
import type { Product } from '../../types/schema';
import { unknownSerial, unknownSerialText } from '../shop/unknown-serial';
import { AmountUnitInput, Button, Field, Input, Message, NumberInput } from '../ui';

interface LineCardProps {
  line: Line;
  /** Missing for a service, and for a product deleted since. */
  product: Product | undefined;
  total: number;
  /** More pieces on this document than in the shop. */
  short: boolean;
  needsSerials: boolean;
  /** Empty until someone tries to create the document. */
  problems: LineProblems;
  onChange: (values: Partial<Line>) => void;
  /** Left out for goods already delivered: their quantity is a fact, and unticking the note removes them. */
  onRemove?: () => void;
}

export function LineCard({ line, product, total, short, needsSerials, problems, onChange, onRemove }: LineCardProps) {
  const name = line.name.trim() || t('Service');
  const normal = product && Number(product.price);
  const changed = normal !== undefined && toNumber(line.price) !== normal;
  const problem = (text: string | undefined) => text && t(text);

  return (
    <section aria-label={name} className="flex flex-col gap-3 border px-4 pb-5 pt-4 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {line.productId ? (
            <>
              <h2 className="type-label break-words">{line.name}</h2>
              {product && <p className="type-mono text-text-tertiary">{product.reference}</p>}
            </>
          ) : (
            <Field label={t('Product or service')} quiet error={problem(problems.name)}>
              <Input value={line.name} onChange={(e) => onChange({ name: e.target.value })} />
            </Field>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <p className="whitespace-nowrap font-semibold">{money(total)}</p>
          {onRemove && (
            <Button
              variant="ghost"
              size="sm"
              className="-mb-3 -mr-3 font-normal text-text-tertiary"
              aria-label={`${t('Remove')} ${name}`}
              onClick={onRemove}
            >
              {t('Remove')}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-3">
        <Field label={t('Quantity')} quiet className="flex-[1_1_90px]" error={problem(problems.quantity)} hint={!onRemove && t('As delivered')}>
          <NumberInput value={line.quantity} disabled={!onRemove} onChange={(value) => onChange({ quantity: value })} />
        </Field>
        <Field label={t('Unit price')} quiet className="flex-[2_1_130px]" error={problem(problems.price)}>
          <NumberInput data-price decimals={2} value={line.price} className={changed ? 'border-accent' : undefined} onChange={(price) => onChange({ price })} />
        </Field>
        <Field label={t('Discount')} quiet className="flex-[2_1_200px]">
          <AmountUnitInput
           
            placeholder="0"
            value={line.discount.value}
            unit={line.discount.unit}
            onChange={(value) => onChange({ discount: { ...line.discount, value } })}
            onUnitChange={(unit) => onChange({ discount: { value: '', unit } })}
          />
        </Field>
      </div>

      {changed && (
        <div className="-my-2 flex flex-wrap items-center gap-x-3">
          <p className="type-small">{t('Normal price: {price}. Changed on this document only.', { price: money(normal) })}</p>
          <Button variant="ghost" size="sm" className="-ml-3" onClick={(e) => {
              onChange({ price: String(normal) });
              // This button goes away.
              e.currentTarget.closest('section')?.querySelector<HTMLElement>('[data-price]')?.focus();
            }}>
            {t('Back to the normal price')}
          </Button>
        </div>
      )}
      {product && short && (
        <Message tone="warning" className="type-small px-3 py-2">
          {Number(product.stock) > 0
            ? t('Only {count} in stock. You can continue if the goods are really there.', { count: quantity(Number(product.stock)) })
            : t('None in stock. You can continue if the goods are really there.')}
        </Message>
      )}
      {product && sellsAtLoss(line, total, Number(product.cost)) && (
        <Message tone="error" className="type-small px-3 py-2">
          {t('You lose money at this price. Buying price: {price} each.', { price: money(product.cost) })}
        </Message>
      )}
      {needsSerials && line.productId && <SerialFields line={line} productId={line.productId} problem={problem(problems.serials)} onChange={onChange} />}
    </section>
  );
}

interface SerialFieldsProps {
  line: Line;
  productId: string;
  problem: string | undefined;
  onChange: (values: Partial<Line>) => void;
}

/** One field per piece. The browser suggests the numbers in stock; a new one can be typed or read with a barcode reader. */
function SerialFields({ line, productId, problem, onChange }: SerialFieldsProps) {
  const list = useId();
  const { data: inShop = [] } = useSerials(productId);
  const registered = inShop.map(({ serial }) => serial);
  const pieces = Math.min(MAX_SERIALS, Math.floor(toNumber(line.quantity)));
  const given = Array.from({ length: pieces }, (_, i) => (line.serials[i] ?? '').trim());
  const wrong = (i: number) => !given[i] || given.indexOf(given[i]) < i;
  const first = given.findIndex((_, i) => wrong(i));
  const used = new Set(line.serials.slice(0, pieces));

  return (
    <div className="flex flex-col gap-2">
      <datalist id={list}>
        {inShop
          .filter(({ serial }) => !used.has(serial))
          .map(({ id, serial }) => (
            <option key={id} value={serial} />
          ))}
      </datalist>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-x-4 gap-y-3">
        {Array.from({ length: pieces }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the field stands for "piece 1", whatever is typed in it
          <Field key={i} label={pieces === 1 ? t('Serial number') : t('Serial number {number}', { number: i + 1 })} quiet error={i === first && problem} hint={unknownSerial(given[i], given, registered) && unknownSerialText()}>
            <Input
              list={list}
              autoComplete="off"
              value={line.serials[i] ?? ''}
              aria-invalid={(problem && wrong(i)) || undefined}
              onChange={(e) => {
                const serials = Array.from({ length: Math.max(pieces, line.serials.length) }, (_, n) => line.serials[n] ?? '');
                serials[i] = e.target.value;
                onChange({ serials });
              }}
            />
          </Field>
        ))}
      </div>
    </div>
  );
}
