import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { CREATE_DOCUMENT, type NewDocument, useCreateDocument, useOrg, useSerialsInStock } from '../../hooks/use-shop';
import { fillLines, priceSale, type Sale, saleDocument, type SaleProblem, saleProblem } from '../../lib/cart';
import { errors } from '../../lib/locales/fr/errors';
import { usualDiscount } from '../../lib/new-document';
import type { DocumentWithDetails, Product } from '../../types/schema';
import { useSaleStore } from './sale-store';

/** The delay offered for the rest when the customer has none of their own. */
const USUAL_DAYS = 30;

export interface SoldSale {
  doc: DocumentWithDetails;
  /** Cash to give back. */
  change: number;
}

/** The sale in progress with its prices, and the one way to charge it or make it a quote. */
export function useSale(products: Product[]) {
  const { sale, held, change: store, next, finish, hold, resume } = useSaleStore();
  const { data: org } = useOrg();
  const contact = useContact(sale.customer?.contactId ?? '');
  const company = useCompany(sale.customer?.companyId ?? '');
  const create = useCreateDocument();
  // Also true for a sale sent before a visit to another screen.
  const saving = useIsMutating({ mutationKey: CREATE_DOCUMENT }) > 0;
  const queries = useQueryClient();
  /** The same, at this very moment: two scans can come before the screen is drawn again. */
  const isSaving = () => queries.isMutating({ mutationKey: CREATE_DOCUMENT }) > 0;
  /** What was sent without an answer. It may have been saved, so the same is sent again as long as nobody touches the sale. */
  const unanswered = useRef<{ sale: Sale; doc: NewDocument; change: number } | null>(null);
  const [tried, setTried] = useState<'invoice' | 'quote' | null>(null);

  const numbered = products.filter((p) => p.has_serials && sale.lines.some((line) => line.productId === p.id)).map((p) => p.id);
  const serials = useSerialsInStock(numbered);
  // Without them nobody can tell a piece that was never registered from one that is.
  const numbersKnown = numbered.length === 0 || (serials.data !== undefined && !serials.isPlaceholderData);
  const lines = fillLines(sale.lines, products, serials.data);
  const price = priceSale(sale, lines, usualDiscount(contact.data, company.data), org?.currency);
  const days = sale.days ?? contact.data?.payment_days ?? company.data?.payment_days ?? USUAL_DAYS;
  const problem = tried && saleProblem(sale, lines, price, tried);
  // Until the customer's usual discount and the serial numbers are known, the sale could still change.
  const waiting = !org || contact.isLoading || company.isLoading || serials.isFetching || !numbersKnown;

  /** Leaves this sale for another one. */
  const leave = (action: () => void) => () => {
    if (isSaving()) return;
    create.reset();
    setTried(null);
    action();
  };

  const save = async (type: 'invoice' | 'quote'): Promise<SoldSale | SaleProblem | null> => {
    if (lines.length === 0 || isSaving()) return null;
    const again = unanswered.current?.sale === sale && unanswered.current.doc.p_type === type ? unanswered.current : null;
    if (!again) {
      if (waiting) return null;
      setTried(type);
      const stop = saleProblem(sale, lines, price, type);
      if (stop) return stop;
    }
    const sent = again ?? { sale, doc: saleDocument(sale, lines, price, days, type), change: type === 'invoice' ? price.change : 0 };
    try {
      const doc = await create.mutateAsync(sent.doc);
      unanswered.current = null;
      finish(sale.id);
      setTried(null);
      return { doc, change: sent.change };
    } catch (error) {
      unanswered.current = (error as Error).message in errors ? null : sent;
      return null;
    }
  };

  return {
    sale,
    held,
    lines,
    price,
    /** In how many days the rest must be paid. */
    days,
    waiting,
    /** The stock's serial numbers could not be read. */
    noNumbers: !numbersKnown && !serials.isFetching,
    retryNumbers: () => void serials.refetch(),
    saving,
    isSaving,
    offline: create.isPaused || (saving && !navigator.onLine),
    /** Only shown once the shopkeeper tried to charge or to make a quote. */
    problem,
    error: create.error as Error | null,
    change: (values: Partial<Sale>) => {
      if (isSaving()) return;
      if (create.isError) create.reset();
      // Another total: an amount chosen for the former one would leave a debt nobody meant.
      store(values.lines ? { received: '', ...values } : values);
    },
    empty: leave(next),
    hold: leave(hold),
    resume: (id: string) => leave(() => resume(id))(),
    /** Each resolves to the document, to what stops it, or to null when it was not saved: `error` then says why. */
    charge: () => save('invoice'),
    quote: () => save('quote'),
  };
}
export type CurrentSale = ReturnType<typeof useSale>;
