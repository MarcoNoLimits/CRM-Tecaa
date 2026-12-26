import { currencyDecimals, currencySymbol, formatNumber } from '../../lib/format';

/** The one big amount of the panel. The currency is smaller, so a long amount fits on one line. */
export const BigAmount = ({ value }: { value: number | string }) => (
  <p className="type-amount">
    {formatNumber(Number(value), currencyDecimals(), currencyDecimals())} <span className="type-title">{currencySymbol()}</span>
  </p>
);
