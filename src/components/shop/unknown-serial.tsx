import { t } from '../../lib/i18n';

/** True when a typed number is not one of the product's pieces in the shop while other pieces are still free. */
export const unknownSerial = (typed: string, onSale: string[], registered: string[]) =>
  typed !== '' && !registered.includes(typed) && registered.some((serial) => !onSale.includes(serial));

/** Only a warning: the shop may have pieces nobody registered. */
export const unknownSerialText = () => <span className="text-warning">{t('This number is not in your stock. Check it.')}</span>;
