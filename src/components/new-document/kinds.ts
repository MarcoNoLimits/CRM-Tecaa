import { t } from '../../lib/i18n';
import type { Kind } from '../../lib/new-document';

/** The words of each kind of document: its name, what it is for, the final button and what is said once it is made. */
export function kindTexts(): Record<Kind, { name: string; about: string; create: string; ready: string }> {
  return {
    invoice: {
      name: t('Invoice'),
      about: t('The customer pays later. The stock goes down right away.'),
      create: t('Create the invoice'),
      ready: t('Invoice ready'),
    },
    paid: {
      name: t('Paid right away'),
      about: t('Invoice and receipt in one document. The stock goes down right away.'),
      create: t('Take payment'),
      ready: t('Invoice and receipt ready'),
    },
    quote: {
      name: t('Quote'),
      about: t('A price offer. The stock does not change.'),
      create: t('Create the quote'),
      ready: t('Quote ready'),
    },
    proforma: {
      name: t('Proforma'),
      about: t('Shows the invoice before it is final. The stock does not change.'),
      create: t('Create the proforma'),
      ready: t('Proforma ready'),
    },
    order: {
      name: t('Order'),
      about: t('The customer wants these products later. The stock does not change yet.'),
      create: t('Save the order'),
      ready: t('Order saved'),
    },
    delivery_note: {
      name: t('Delivery note'),
      about: t('Goes with the goods. To be invoiced afterwards.'),
      create: t('Create the delivery note'),
      ready: t('Delivery note ready'),
    },
    transport_note: {
      name: t('Transport note'),
      about: t('For goods on the road, with the vehicle and the route.'),
      create: t('Create the transport note'),
      ready: t('Transport note ready'),
    },
    grouped: {
      name: t('Group invoice'),
      about: t('One invoice for several deliveries.'),
      create: t('Create the group invoice'),
      ready: t('Group invoice ready'),
    },
  };
}
