import { useId } from 'react';
import { useSerials } from '../../hooks/use-shop';
import { t } from '../../lib/i18n';
import type { FullLine } from '../../lib/cart';
import { Field, Input } from '../ui';

/** One serial number per piece: chosen from those in stock, scanned or typed. */
export function SerialFields({ line, onChange }: { line: FullLine; onChange: (serials: string[]) => void }) {
  const list = useId();
  const { data: inStock = [] } = useSerials(line.product.id);
  const pieces = Array.from({ length: line.quantity }, (_, i) => line.serials[i] ?? '');
  return (
    <div className="flex w-full flex-col gap-3">
      <datalist id={list}>
        {inStock
          .filter(({ serial }) => !pieces.includes(serial))
          .map(({ id, serial }) => (
            <option key={id} value={serial} />
          ))}
      </datalist>
      {pieces.map((serial, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are only told apart by their place
        <Field key={i} label={t('Serial number {number}', { number: i + 1 })} quiet>
          <Input
            list={list}
            autoComplete="off"
            aria-label={t('Serial number {number} of {name}', { number: i + 1, name: line.product.name })}
            value={serial}
            onChange={(e) => onChange(pieces.map((piece, at) => (at === i ? e.target.value : piece)))}
          />
        </Field>
      ))}
    </div>
  );
}
