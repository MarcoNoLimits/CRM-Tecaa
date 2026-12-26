import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Debt, goesOver } from '../../lib/new-document';

/** Under the chosen customer: what they owe and their limit. `added` is what is being sold on credit now, 0 when it is paid. */
export function CustomerDebt({ debts, added }: { debts: Debt[]; added: number }) {
  const over = debts.find((debt) => added > 0 && goesOver(debt, added));
  const debt = over ?? debts[0];
  if (!debt) return null;
  return (
    <p aria-live="polite" className="type-small text-text-tertiary">
      <span className={over || debt.late ? 'text-error' : undefined}>{over ? overText(over) : owesText(debt)}</span>
      {!over && debt.limit !== null && ` ${t('Limit: {limit}', { limit: money(debt.limit) })}`}
    </p>
  );
}

const overText = ({ owed, limit }: Debt) => t('Over the limit of {limit}: already owes {owed}', { limit: money(limit), owed: money(owed) });

function owesText({ owed, late }: Debt) {
  if (!(owed > 0)) return t('Owes nothing.');
  if (!late) return t('Already owes {owed}.', { owed: money(owed) });
  return t('Already owes {owed}, with {count} late invoice.|Already owes {owed}, with {count} late invoices.', { owed: money(owed), count: late });
}
