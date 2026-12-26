import { type FormEvent, useEffect, useRef, useState } from 'react';
import { t } from '../../lib/i18n';
import { AmountInput } from '../shop/amount-input';
import { Button, Field, Input } from '../ui';

interface FreeLineProps {
  /** What was typed in the search, when no product has that name. */
  name?: string;
  onAdd: (name: string, price: string) => void;
  onCancel: () => void;
}

/** A repair, a service or anything else that is not in the product list: a name and a price. */
export function FreeLine({ name: found = '', onAdd, onCancel }: FreeLineProps) {
  const [name, setName] = useState(found);
  const [price, setPrice] = useState('');
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const noName = !name.trim();
  const noPrice = !(Number(price) > 0);
  const focus = (field: 'name' | 'price') => form.current?.querySelectorAll('input')[field === 'name' ? 0 : 1].focus();

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it opens, on the first thing to fill in
  useEffect(() => focus(noName ? 'name' : 'price'), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!noName && !noPrice) return onAdd(name.trim(), price);
    setTried(true);
    focus(noName ? 'name' : 'price');
  };

  return (
    <form
      ref={form}
      noValidate
      aria-label={t('Other item or service')}
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className="flex flex-wrap items-start gap-4 border-b py-4"
    >
      <Field label={t('Item or service')} error={tried && noName && t('Write the name of the item or service')} className="flex-[1_1_200px]">
        <Input autoComplete="off" placeholder={t('Repair, installation…')} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('Price')} error={tried && noPrice && t('Write a price')} className="flex-[1_1_150px]">
        <AmountInput value={price} onChange={setPrice} />
      </Field>
      {/* On one row, level with the fields, whose labels are above. */}
      <div className="flex w-full gap-1 [@container(min-width:600px)]:w-auto [@container(min-width:600px)]:pt-8">
        <Button type="submit" variant="secondary">
          {t('Add')}
        </Button>
        <Button variant="ghost" className="px-3" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  );
}
