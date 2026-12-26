import { Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useSerialsInStock } from '../../hooks/use-shop';
import { addFree, addSerial, changeLine, type FullLine, losesMoney, type SaleLine, type SaleProblem } from '../../lib/cart';
import { amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';
import { Button, ConfirmButton, Field, Input, NumberInput, QuantityStepper, Tag } from '../ui';
import { FreeLine } from './free-line';
import { putBack, settledPrice } from './sale-edits';
import { useSaleStore } from './sale-store';
import type { CurrentSale } from './use-sale';

interface SaleTableProps {
  current: CurrentSale;
  /** Returns the quantity kept, which is less than asked when the stock is short. */
  onQuantity: (product: Product, wanted: number) => number;
  /** The key of the line just added: it turns green for a moment. */
  highlight?: string | null;
  /** After Enter in a price: ready for the next product. */
  onDone: () => void;
}

/** A line that was removed, and the sale as that left it: any other change to the sale ends the offer to put it back. */
interface Removed {
  line: SaleLine;
  name: string;
  at: number;
  after: SaleLine[];
}

// Read from the store: a scan can come before the screen is drawn again.
const linesNow = () => useSaleStore.getState().sale.lines;

/** What is being sold. Its columns follow its own width, not the screen's: beside the menu and the payment it can be narrow. */
export function SaleTable({ current, onQuantity, highlight, onDone }: SaleTableProps) {
  const { sale, lines, price, saving, waiting, problem } = current;
  const [removed, setRemoved] = useState<Removed | null>(null);
  /** The sale the form was opened for: the next one starts without it. */
  const [freeFor, setFreeFor] = useState<string | null>(null);
  // The same question as in useSale, so the same answer, without asking twice.
  const inStock = useSerialsInStock(lines.flatMap(({ product }) => (product?.has_serials ? product.id : []))).data;

  const undo = removed?.after === sale.lines ? removed : null;
  const undoAt = undo ? Math.min(undo.at, lines.length) : -1;
  const edit = (lines: SaleLine[]) => current.change({ lines });

  const setCount = (line: FullLine, wanted: number) => {
    if (saving) return;
    const before = linesNow();
    const at = before.findIndex(({ key }) => key === line.key);
    if (line.product) onQuantity(line.product, wanted);
    else edit(changeLine(before, line.key, { quantity: wanted }));
    const after = linesNow();
    if (at >= 0 && !after.some(({ key }) => key === line.key)) setRemoved({ line: before[at], name: line.name, at, after });
  };

  const undoRow = undo && (
    <li key="removed" className="flex min-h-[68px] items-center justify-between gap-4 border-b py-2">
      <span className="min-w-0 break-words text-text-tertiary">{t('Removed: {name}', { name: undo.name })}</span>
      <Button variant="ghost" className="shrink-0 px-3" onClick={() => edit(putBack(linesNow(), undo.line, undo.at))}>
        {t('Put back')}
      </Button>
    </li>
  );

  return (
    <section aria-label={t('Sale in progress')} className="[container-type:inline-size]">
      <p role="status" className="sr-only">
        {undo && t('Removed: {name}', { name: undo.name })}
      </p>
      {lines.length > 0 && (
        <div
          aria-hidden
          className="type-small hidden grid-cols-[minmax(0,1fr)_134px_112px_96px] gap-x-4 py-2 text-text-tertiary [@container(min-width:570px)]:grid"
        >
          <span>{t('Product')}</span>
          <span className="text-center">{t('Quantity')}</span>
          <span className="pr-[9px] text-right">{t('Unit price')}</span>
          <span className="text-right">{t('Total')}</span>
        </div>
      )}
      {(lines.length > 0 || undo) && (
        <ul className="border-t border-border-strong">
          {/* The last one added is on top, where it can be seen. */}
          {[...lines.flatMap((line, i) => [
            i === undoAt && undoRow,
            <SaleRow
              key={line.key}
              line={line}
              total={price.lines[i].gross}
              saving={saving}
              waiting={waiting}
              registered={inStock?.get(line.productId ?? '')}
              problem={problem?.key === line.key ? problem : null}
              highlighted={highlight === line.key}
              onQuantity={(wanted) => setCount(line, wanted)}
              onEdit={edit}
              onDone={onDone}
            />,
          ]), undoAt === lines.length && undoRow].reverse()}
        </ul>
      )}
      {lines.length === 0 && (
        <p className="border-b py-8 text-text-tertiary">{t('The sale is empty. Find a product or tap one of the best sellers.')}</p>
      )}
      {freeFor === sale.id ? (
        <FreeLine
          onAdd={(name, typed) => {
            if (saving) return;
            edit(addFree(linesNow(), name, typed));
            setFreeFor(null);
          }}
          onCancel={() => setFreeFor(null)}
        />
      ) : (
        <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-x-4">
          <Button variant="ghost" className="-ml-3 px-3" disabled={saving} onClick={() => setFreeFor(sale.id)}>
            <Plus size={20} strokeWidth={1.5} aria-hidden />
            {t('Other item or service')}
          </Button>
          {lines.length > 0 && (
            <ConfirmButton
              quiet
              label={t('Empty the sale')}
              confirmLabel={t('Click again to confirm')}
              disabled={saving}
              onConfirm={current.empty}
              className="border-transparent px-0 text-sm font-normal"
            />
          )}
        </div>
      )}
    </section>
  );
}

interface SaleRowProps {
  line: FullLine;
  total: number;
  saving: boolean;
  waiting: boolean;
  /** This product's numbers in stock. */
  registered: string[] | undefined;
  problem: SaleProblem | null;
  highlighted: boolean;
  onDone: () => void;
  onQuantity: (wanted: number) => void;
  onEdit: (lines: SaleLine[]) => void;
}

function SaleRow({ line, total, saving, waiting, registered, problem, highlighted, onQuantity, onEdit, onDone }: SaleRowProps) {
  const { key, name, product, quantity } = line;
  const id = useId();
  const row = useRef<HTMLLIElement>(null);
  const priceBefore = useRef(line.price);

  // Also when one more of the same product is added.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the quantity is what makes it flash again
  useEffect(() => {
    if (!highlighted || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    row.current?.animate([{ backgroundColor: 'var(--color-accent-soft)' }, { backgroundColor: 'transparent' }], { duration: 1200, easing: 'ease-out' });
  }, [highlighted, quantity]);

  /** Leaving the field: nothing changes when nothing was typed. */
  const settle = () => {
    const now = linesNow().find((l) => l.key === key);
    if (!now) return;
    const kept = settledPrice(now.price, priceBefore.current, product);
    if (kept !== now.price) onEdit(changeLine(linesNow(), key, { price: kept }));
  };

  const priceError = problem?.where === 'price' && t(problem.text);
  const typedPrice = line.price !== null && line.price !== '';
  const changed = product !== null && typedPrice && line.unitPrice !== Number(product.price);
  // An empty field is someone about to type, not a price of 0.
  const loss = line.price !== '' && losesMoney(line);
  const notes = [changed && `${id}-usual`, loss && `${id}-loss`, priceError && `${id}-price`].filter(Boolean).join(' ');

  return (
    <li
      ref={row}
      className="grid scroll-my-4 grid-cols-[134px_minmax(0,1fr)_auto] gap-x-4 border-b py-3.5 [@container(min-width:570px)]:grid-cols-[minmax(0,1fr)_134px_112px_96px] [@container(min-width:570px)]:py-2.5"
    >
      <div className="col-span-2 min-w-0 [@container(min-width:570px)]:col-auto [@container(min-width:570px)]:pt-2.5">
        <p className="break-words font-semibold">{name}</p>
        {product?.has_serials && (
          <Serials line={line} saving={saving} waiting={waiting} registered={registered} problem={problem} onEdit={onEdit} />
        )}
      </div>
      <div className="mt-3 [@container(min-width:570px)]:mt-0">
        <QuantityStepper name={name} value={quantity} onChange={onQuantity} removes />
      </div>
      <div className="col-span-2 mt-3 flex min-w-0 flex-row-reverse items-center gap-3 self-start [@container(min-width:570px)]:col-auto [@container(min-width:570px)]:mt-0 [@container(min-width:570px)]:block">
        <NumberInput
          decimals={2}
          aria-label={t('Unit price of {name}', { name })}
          aria-invalid={priceError ? true : undefined}
          aria-describedby={notes || undefined}
          readOnly={saving}
          value={line.price ?? String(Number(product?.price ?? 0))}
          onChange={(price) => onEdit(changeLine(linesNow(), key, { price }))}
          onFocus={() => {
            priceBefore.current = line.price;
          }}
          onBlur={settle}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onEdit(changeLine(linesNow(), key, { price: priceBefore.current }));
            if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Enter') onDone();
          }}
          className="w-28 shrink-0 px-2 text-right font-mono"
        />
        {changed && (
          <s id={`${id}-usual`} className="type-mono block text-right text-text-tertiary [@container(max-width:330px)]:hidden [@container(min-width:570px)]:pr-[9px] [@container(min-width:570px)]:pt-1">
            <span className="sr-only">{t('Usual price')} </span>
            {amount(product.price)}
          </s>
        )}
      </div>
      <p className="col-start-3 row-start-1 whitespace-nowrap text-right font-mono [@container(min-width:570px)]:col-auto [@container(min-width:570px)]:row-auto [@container(min-width:570px)]:pt-2.5">
        <span className="sr-only">{t('Total')} </span>
        {amount(total)}
      </p>
      {priceError && (
        <p id={`${id}-price`} role="alert" className="type-small col-span-full mt-2 text-right text-error [@container(min-width:570px)]:pr-28">
          {priceError}
        </p>
      )}
      {loss && (
        <p id={`${id}-loss`} className="col-span-full mt-2">
          <Tag tone="amber" className="whitespace-normal">
            {t('Cheaper than your buying price')}
          </Tag>
        </p>
      )}
    </li>
  );
}

type SerialsProps = Pick<SaleRowProps, 'line' | 'saving' | 'waiting' | 'registered' | 'problem' | 'onEdit'>;

/** The number of each piece, only to be read. One field, and only for a piece the shop never registered. */
function Serials({ line, saving, waiting, registered, problem, onEdit }: SerialsProps) {
  const { key, name, product, pieces, missing } = line;
  const [typed, setTyped] = useState('');
  const [twice, setTwice] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  // Numbers are read again now and then: a field already there must not go away under the fingers.
  const [asking, setAsking] = useState(false);
  const ask = missing > 0 && (asking || !waiting);
  if (ask !== asking) setAsking(ask);

  const add = () => {
    const serial = typed.trim();
    if (!product || !serial || saving) return;
    if (pieces.includes(serial)) return setTwice(true);
    onEdit(addSerial(linesNow(), product, serial));
    setTyped('');
  };
  /** Back into the field, to fix a typing mistake. */
  const correct = (serial: string) => {
    if (saving) return;
    onEdit(changeLine(linesNow(), key, { serials: line.serials.filter((s) => s !== serial) }));
    setTyped(serial);
    setTwice(false);
    // Once the field is there.
    setTimeout(() => field.current?.focus());
  };
  const unregistered = (serial: string) => !waiting && line.serials.includes(serial) && !registered?.includes(serial);

  return (
    <>
      {pieces.length > 0 && (
        <ul className="flex flex-wrap items-center gap-x-3 text-text-tertiary">
          {pieces.map((serial) => (
            <li key={serial} className="type-mono flex min-w-0 items-center gap-1 whitespace-normal">
              <span className="break-all">{t('No. {number}', { number: serial })}</span>
              {unregistered(serial) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-text font-normal"
                  aria-label={t('Correct the serial number {number}', { number: serial })}
                  onClick={() => correct(serial)}
                >
                  {t('Correct')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {ask && (
        <Field
          label={t('Serial number')}
          quiet
          className="mt-2 max-w-xs"
          hint={missing > 1 && t('Still {count} to write', { count: missing })}
          error={twice ? t('The same serial number is written twice') : problem?.where === 'serial' && t(problem.text)}
        >
          <Input
            ref={field}
            aria-label={t('Serial number of {name}', { name })}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            readOnly={saving}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setTwice(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) add();
            }}
            onBlur={add}
            className="font-mono"
          />
        </Field>
      )}
    </>
  );
}
