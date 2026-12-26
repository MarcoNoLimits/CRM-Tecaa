import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type HeldSale, newSale, type Sale } from '../../lib/cart';
import { isDemo } from '../../lib/demo/mode';

interface SaleStore {
  sale: Sale;
  /** Put aside while someone else is served, the latest first. */
  held: HeldSale[];
  change: (values: Partial<Sale>) => void;
  /** Empties the sale and gives the next one its own id. */
  next: () => void;
  /** This sale was saved: it goes away, wherever it is, and any other one stays. */
  finish: (id: string) => void;
  hold: () => void;
  /** Takes a sale back. The one in progress, if it has something, takes its place. */
  resume: (id: string) => void;
  /** Signing out: nothing is left for the next person. */
  reset: () => void;
}

const putAside = ({ sale, held }: Pick<SaleStore, 'sale' | 'held'>): HeldSale[] =>
  sale.lines.length > 0 ? [{ ...sale, heldAt: Date.now() }, ...held] : held;

/** The sale in progress and those on hold. They survive a visit to another screen, for instance to add an unknown product. */
export const useSaleStore = create<SaleStore>()(
  persist(
    (set) => ({
      sale: newSale(),
      held: [],
      change: (values) => set(({ sale }) => ({ sale: { ...sale, ...values } })),
      next: () => set({ sale: newSale() }),
      finish: (id) => set(({ sale, held }) => ({ sale: sale.id === id ? newSale() : sale, held: held.filter((other) => other.id !== id) })),
      hold: () => set((state) => ({ sale: newSale(), held: putAside(state) })),
      resume: (id) =>
        set((state) => {
          const back = state.held.find((sale) => sale.id === id);
          if (!back) return state;
          const { heldAt: _, ...sale } = back;
          return { sale, held: putAside(state).filter((other) => other.id !== id) };
        }),
      reset: () => set({ sale: newSale(), held: [] }),
    }),
    {
      // A new name when the shape of a sale changes: an old one could not be read.
      name: isDemo ? 'crm-sale-2-demo' : 'crm-sale-2',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ sale, held }) => ({ sale, held }),
    },
  ),
);
