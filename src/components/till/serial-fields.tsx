import { useId } from 'react';
import { useSerials } from '../../hooks/use-shop';
import { t } from '../../lib/i18n';
import type { FullLine } from '../../lib/cart';
import { unknownSerial, unknownSerialText } from '../shop/unknown-serial';
import { Field, Input } from '../ui';

/** One serial number per piece: chosen from those in stock, scanned or typed. */
export function SerialFields({ line, checked, onChange }: { line: FullLine; checked: boolean; onChange: (serials: string[]) => void }) {
  const list = useId();
  const { data: inStock = [] } = useSerials(line.product.id);
  const registered = inStock.map(({ serial }) => serial);
  const pieces = Array.from({ length: line.quantity }, (_, i) => line.serials[i] ?? '');
  const given = pieces.map((serial) => serial.trim());
  const wrong = given.map((serial, i) => checked && (!serial || given.indexOf(serial) < i));
  const first = wrong.indexOf(true);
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
        <Field
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are only told apart by their place
          key={i}
          label={t('Serial number {number}', { number: i + 1 })}
          quiet
          hint={unknownSerial(given[i], given, registered) && unknownSerialText()}
          error={i === first && (given[i] ? t('The same serial number is there twice') : t('Give one serial number for each piece'))}
        >
          <Input
            list={list}
            autoComplete="off"
            aria-invalid={wrong[i] || undefined}
            aria-label={t('Serial number {number} of {name}', { number: i + 1, name: line.product.name })}
            value={serial}
            onChange={(e) => onChange(pieces.map((piece, at) => (at === i ? e.target.value : piece)))}
          />
        </Field>
      ))}
    </div>
  );
}
