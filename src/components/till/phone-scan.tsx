import { formatNumber } from '../../lib/format';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { ChargeButton } from './sale-panel';
import type { CurrentSale } from './use-sale';

/** Under the camera on a phone: what is in the sale so far, and the button to charge it. */
export function PhoneScan({ notice, current, onCharge }: { notice: React.ReactNode; current: CurrentSale; onCharge: () => void }) {
  return (
    <>
      {notice}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
        <h2 className="type-title">{t('New sale')}</h2>
        {current.lines.length === 0 && <p className="border-t pt-3 text-text-tertiary">{t('Point the camera at the barcode')}</p>}
        <ul>
          {current.lines.map(({ product, quantity: count }) => (
            <li key={product.id} className="flex items-center justify-between gap-3 border-t py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{product.name}</p>
                <p className="type-small text-text-tertiary">
                  {quantity(count)} × {formatNumber(Number(product.price), 2)}
                </p>
              </div>
              <span className="type-mono">{formatNumber(count * Number(product.price), 2)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="shrink-0 border-t px-5 pb-8 pt-4">
        <ChargeButton current={current} onCharge={onCharge} />
      </div>
    </>
  );
}
