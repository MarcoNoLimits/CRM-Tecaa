import { useState } from 'react';
import { delayText, discountText, type Terms } from '../../lib/customers';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { AmountInput } from '../shop/amount-input';
import { Button, Field, Message, NativeSelect, NumberInput } from '../ui';

/** The three terms as typed. An empty limit means there is none. */
export interface TermsDraft {
  days: string;
  limit: string;
  discount: string;
}
export const NO_TERMS: TermsDraft = { days: '0', limit: '', discount: '' };
const DAYS = [0, 7, 15, 30];

const draftOf = (terms: Terms): TermsDraft => ({
  days: String(terms.payment_days ?? 0),
  limit: terms.credit_limit == null ? '' : String(Number(terms.credit_limit)),
  discount: Number(terms.usual_discount) ? String(Number(terms.usual_discount)) : '',
});

export const termsOf = (draft: TermsDraft): Terms => ({
  payment_days: Number(draft.days) || null,
  credit_limit: draft.limit === '' ? null : Number(draft.limit),
  usual_discount: Number(draft.discount || 0),
});

export const termsAreValid = (draft: TermsDraft) => Number(draft.discount || 0) <= 100;

export function CreditFields({ value, onChange }: { value: TermsDraft; onChange: (value: TermsDraft) => void }) {
  const days = DAYS.includes(Number(value.days)) ? DAYS : [...DAYS, Number(value.days)].sort((a, b) => a - b);
  return (
    <>
      <Field label={t('Payment delay')}>
        <NativeSelect value={value.days} onChange={(e) => onChange({ ...value, days: e.target.value })}>
          {days.map((count) => (
            <option key={count} value={count}>
              {count ? t('{count} day|{count} days', { count }) : t('Pays on the spot')}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={t('Can owe up to')} hint={t('Leave empty for no limit.')}>
        <AmountInput value={value.limit} onChange={(limit) => onChange({ ...value, limit })} />
      </Field>
      <Field label={t('Usual discount, %')} error={!termsAreValid(value) && t('Enter a percentage from 0 to 100.')}>
        <NumberInput decimals={2} value={value.discount} onChange={(discount) => onChange({ ...value, discount })} />
      </Field>
    </>
  );
}

/** The same fields behind one link, for forms where a name is enough. */
export function OptionalCreditFields(props: React.ComponentProps<typeof CreditFields>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && <CreditFields {...props} />}
      <Button variant="ghost" className="justify-start self-start px-0 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? t('Hide credit and discount') : t('Add credit and discount')}
      </Button>
    </>
  );
}

/** A customer's terms, with one button to change them in place. */
export function CreditTerms({ terms, onSave }: { terms: Terms; onSave: (terms: Terms) => Promise<unknown> }) {
  const [draft, setDraft] = useState<TermsDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!draft) {
    const lines = [
      [t('Payment delay'), delayText(terms)],
      [t('Limit'), terms.credit_limit == null ? t('No limit') : money(terms.credit_limit)],
      [t('Usual discount'), discountText(terms)],
    ];
    return (
      <section aria-label={t('Credit and discount')} className="flex flex-col gap-3">
        <h2 className="type-label">{t('Credit and discount')}</h2>
        <dl className="flex flex-col gap-2">
          {lines.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-4">
              <dt className="text-text-tertiary">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <Button variant="ghost" className="self-start px-0" aria-label={t('Change credit and discount')} onClick={() => setDraft(draftOf(terms))}>
          {t('Change')}
        </Button>
      </section>
    );
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!termsAreValid(draft)) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(termsOf(draft));
      setDraft(null);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form aria-label={t('Credit and discount')} onSubmit={save} className="flex flex-col gap-4">
      <h2 className="type-label">{t('Credit and discount')}</h2>
      <CreditFields value={draft} onChange={setDraft} />
      {failed && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" isLoading={saving}>
          {t('Save')}
        </Button>
        <Button
          variant="ghost"
          disabled={saving}
          onClick={() => {
            setDraft(null);
            setFailed(false);
          }}
        >
          {t('Cancel')}
        </Button>
      </div>
    </form>
  );
}
