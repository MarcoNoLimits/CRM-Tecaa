import { useState } from 'react';
import { quantity } from '../../lib/documents';
import { amount, currencySymbol, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { methodName } from '../../lib/reports';
import type { ShopReport } from '../../types/schema';
import { Button, Section, TableBox } from '../ui';

const FIRST = 5;

export function BestSellers({ products }: { products: ShopReport['products'] }) {
  const [all, setAll] = useState(false);
  return (
    <Section title={t('Best sellers')}>
      <TableBox label={t('Best sellers')} minWidth={0}>
        <table className="data-table max-sm:[&_:is(td,th)]:px-2">
          <thead>
            <tr>
              <th scope="col" className="w-2/5">{t('Product')}</th>
              <th scope="col" className="num">{t('Sold')}</th>
              <th scope="col" className="num">{currencySymbol()}</th>
              <th scope="col" className="num">{t('Profit')}</th>
            </tr>
          </thead>
          <tbody>
            {(all ? products : products.slice(0, FIRST)).map((product) => (
              <tr key={product.product_id ?? product.name}>
                <th scope="row" className="[overflow-wrap:anywhere]">{product.name}</th>
                <td className="num type-mono">{quantity(Number(product.quantity))}</td>
                <td className="num type-mono">{amount(product.total)}</td>
                <td className="num type-mono">{amount(product.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
      {!all && products.length > FIRST && (
        <Button variant="secondary" className="self-start print:hidden" onClick={() => setAll(true)}>
          {t('Show more')}
        </Button>
      )}
    </Section>
  );
}

export function PaymentTotals({ methods }: { methods: ShopReport['methods'] }) {
  return (
    <Section title={t('How these sales were paid')}>
      <p className="type-small text-text-tertiary">{t('A payment received later counts with its sale.')}</p>
      <dl>
        {methods.map(({ method, total }) => (
          <div key={method} className="flex justify-between gap-4 border-t py-3">
            <dt>{methodName(method)}</dt>
            <dd className="type-mono">{money(total)}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
