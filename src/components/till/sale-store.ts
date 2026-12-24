import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { newSale, type Sale } from '../../lib/cart';
import { isDemo } from '../../lib/demo/mode';

interface SaleStore {
  sale: Sale;
  change: (values: Partial<Sale>) => void;
  /** Empties the sale and gives the next one its own id. */
  reset: () => void;
}

/** The sale in progress. It survives a visit to another screen, for instance to add an unknown product. */
export const useSaleStore = create<SaleStore>()(
  persist(
    (set) => ({
      sale: newSale(),
      change: (values) => set(({ sale }) => ({ sale: { ...sale, ...values } })),
      reset: () => set({ sale: newSale() }),
    }),
    {
      name: isDemo ? 'crm-sale-demo' : 'crm-sale',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ sale }) => ({ sale }),
    },
  ),
);
