import { useState } from 'react';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { useCreateDocument, useOrg } from '../../hooks/use-shop';
import { fillLines, priceSale, type Sale, saleDocument, saleProblem } from '../../lib/cart';
import { paymentDays, usualDiscount } from '../../lib/new-document';
import type { DocumentWithDetails, Product } from '../../types/schema';
import { useSaleStore } from './sale-store';

/** The sale in progress with its prices, and the one way to charge it. */
export function useSale(products: Product[]) {
  const { sale, change: store, reset } = useSaleStore();
  const { data: org } = useOrg();
  const contact = useContact(sale.customer?.contactId ?? '');
  const company = useCompany(sale.customer?.companyId ?? '');
  const create = useCreateDocument();
  const [tried, setTried] = useState(false);

  const lines = fillLines(sale.lines, products);
  const price = priceSale(sale, lines, usualDiscount(contact.data, company.data), org?.currency);
  const problem = saleProblem(sale, lines, price);
  // Until the customer's usual discount is known, the total could still change.
  const waiting = !org || contact.isLoading || company.isLoading;

  return {
    sale,
    lines,
    price,
    empty: () => {
      create.reset();
      setTried(false);
      reset();
    },
    waiting,
    creditDays: paymentDays(contact.data, company.data),
    saving: create.isPending,
    offline: create.isPaused,
    /** Only shown once the shopkeeper tried to charge. */
    problem: tried ? problem : null,
    error: create.error as Error | null,
    change: (values: Partial<Sale>) => {
      if (create.isPending) return;
      if (create.isError) create.reset();
      store(values);
    },
    /** Resolves to null when the sale could not be charged; `problem` or `error` then says why. */
    charge: async (): Promise<{ doc: DocumentWithDetails; change: number } | null> => {
      if (lines.length === 0 || waiting || create.isPending) return null;
      setTried(true);
      if (problem) return null;
      try {
        const doc = await create.mutateAsync(saleDocument(sale, lines, price));
        reset();
        setTried(false);
        return { doc, change: price.change };
      } catch {
        return null;
      }
    },
  };
}
export type CurrentSale = ReturnType<typeof useSale>;
