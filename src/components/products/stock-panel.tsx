import { useState } from 'react';
import { useAdjustStock, useCountStock, useSerials } from '../../hooks/use-shop';
import { quantity } from '../../lib/documents';
import { resendText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';
import { StockTag } from '../shop/status';
import { Button, ButtonLink, Checkbox, Field, Input, Message, NumberInput, Segmented } from '../ui';

type Operation = 'add' | 'remove' | 'count';

const NO_PIECE = 'stock-no-piece';

/** What is left, and the three ways to change it by hand. */
export function StockPanel({ product }: { product: Product }) {
  const adjust = useAdjustStock();
  const [id, setId] = useState(() => crypto.randomUUID());
  const count = useCountStock();
  const [operation, setOperation] = useState<Operation>('add');
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [asked, setAsked] = useState(false);
  const [gone, setGone] = useState<string[]>([]);
  const serials = useSerials(product.has_serials ? product.id : null).data ?? [];

  const stock = Number(product.stock);
  /** The pieces are known one by one: say which ones leave rather than how many. */
  const numbered = serials.length > 0;
  const choosing = numbered && operation === 'remove';
  const pieces = choosing ? gone.length : Number(typed || 0);
  const tooMany = operation === 'remove' && pieces > stock;
  const { isPending, isSuccess, error } = operation === 'count' ? count : adjust;
  const empty = choosing ? pieces === 0 : typed === '' || (operation !== 'count' && pieces === 0);
  /** Pieces with serial numbers come in one by one, on the Restock screen. */
  const viaRestock = product.has_serials && operation === 'add';

  const forget = () => {
    setAsked(false);
    adjust.reset();
    count.reset();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending || tooMany) return;
    if (empty) return setAsked(true);
    const p_note = reason.trim() || null;
    const done = {
      onSuccess: () => {
        setId(crypto.randomUUID());
        setTyped('');
        setGone([]);
        setReason('');
      },
    };
    if (operation === 'count') count.mutate({ p_product: product.id, p_counted: pieces, p_note }, done);
    else if (operation === 'add') adjust.mutate({ p_id: id, p_product: product.id, p_change: pieces, p_reason: 'restock', p_note }, done);
    else adjust.mutate({ p_id: id, p_product: product.id, p_change: -pieces, p_reason: 'removal', p_note, ...(choosing && { p_serials: gone }) }, done);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p>{t('In the shop')}</p>
          <p className="type-amount">{quantity(stock)}</p>
        </div>
        <StockTag product={{ stock, low_stock: Number(product.low_stock) }} />
      </div>
      <p className="type-small text-text-tertiary">{t('Warning at {count}', { count: quantity(Number(product.low_stock)) })}</p>
      <Segmented<Operation>
        label={t('Stock change')}
        columns={numbered ? 2 : 3}
        options={[
          { value: 'add', label: t('Add') },
          { value: 'remove', label: t('Remove') },
          ...(numbered ? [] : [{ value: 'count' as const, label: t('Count') }]),
        ]}
        value={operation}
        onChange={(next) => {
          setOperation(next);
          forget();
        }}
      />
      {viaRestock ? (
        <>
          <p>{t('Each piece has its own serial number. Add the pieces that arrived in Restock, with their numbers.')}</p>
          <ButtonLink to={`/restock?product=${product.id}`}>{t('Go to Restock')}</ButtonLink>
        </>
      ) : (
        <>
          {choosing ? (
            <fieldset className="flex flex-col gap-2" aria-describedby={asked ? NO_PIECE : undefined}>
              <legend className="mb-2">{t('Which pieces leave?')}</legend>
              <div className="max-h-72 overflow-y-auto border">
                {serials.map(({ id, serial }) => (
                  <label key={id} htmlFor={`gone-${id}`} className="flex min-h-11 cursor-pointer items-center gap-3 border-b px-3 last:border-b-0">
                    <Checkbox
                      id={`gone-${id}`}
                      checked={gone.includes(serial)}
                      onCheckedChange={(checked) => {
                        setGone(checked ? [...gone, serial] : gone.filter((other) => other !== serial));
                        forget();
                      }}
                    />
                    <span className="type-mono break-all">{serial}</span>
                  </label>
                ))}
              </div>
              {asked && (
                <p id={NO_PIECE} role="alert" className="type-small text-error">
                  {t('Tick at least one piece')}
                </p>
              )}
            </fieldset>
          ) : (
          <Field
            label={operation === 'count' ? t('How many did you count?') : t('How many?')}
            error={tooMany ? t('There is not that much in stock') : asked && t('Write a quantity')}
          >
            <NumberInput
              value={typed}
              onChange={(value) => {
                setTyped(value);
                forget();
              }}
            />
          </Field>
          )}
          <Field label={t('Reason')}>
            <Input value={reason} placeholder={t('For example: 2 broken on the way')} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {error && <Message tone="error">{resendText(error)}</Message>}
          {isSuccess && <Message tone="success">{t('The stock is up to date')}</Message>}
          <Button type="submit" isLoading={isPending}>
            {t('Update stock')}
          </Button>
        </>
      )}
    </form>
  );
}
