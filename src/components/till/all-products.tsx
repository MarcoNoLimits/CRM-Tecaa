import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { mostOf } from '../../lib/cart';
import { type ProductFinder, typesOf } from '../../lib/find-product';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { Button, DrawerBody, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerRoot, DrawerTitle, Input } from '../ui';
import { ProductRow, TypeButtons } from './product-search';

const SHOWN = 200;

interface AllProductsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  /** From productFinder. */
  find: ProductFinder<Product>;
  quantityOf: (productId: string) => number;
  onPick: (product: Product) => void;
}

/** Everything the shop sells, by type. It stays open, to add several products in a row. */
export function AllProducts({ open, onOpenChange, ...list }: AllProductsProps) {
  return (
    <DrawerRoot open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('All products')}</DrawerTitle>
          <DrawerDescription>{t('Tap a product to add it to the sale.')}</DrawerDescription>
        </DrawerHeader>
        <ProductList {...list} />
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full">
              {t('Back to the sale')}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </DrawerRoot>
  );
}

function ProductList({ products, find, quantityOf, onPick }: Omit<AllProductsProps, 'open' | 'onOpenChange'>) {
  const [text, setText] = useState('');
  const [type, setType] = useState('');
  const [limit, setLimit] = useState(SHOWN);
  const typed = text.trim();
  const types = useMemo(() => typesOf(products), [products]);

  // Searching puts the best answer first. Otherwise by type, then by name as the products already are.
  const groups = useMemo(() => {
    if (typed) {
      const exact = find(typed);
      const all = exact.length > 0 ? exact : find.near(typed);
      const inType = all.filter((product) => !type || product.category === type);
      return [{ title: '', products: inType.length > 0 ? inType : all }];
    }
    const untyped = type ? [] : products.filter(({ category }) => !category);
    return [
      ...(type ? [type] : types).map((title) => ({ title, products: products.filter(({ category }) => category === title) })),
      ...(untyped.length > 0 ? [{ title: types.length > 0 ? t('No type') : '', products: untyped }] : []),
    ];
  }, [products, find, typed, type, types]);
  const total = groups.reduce((sum, group) => sum + group.products.length, 0);
  let room = limit;

  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 border-b px-4 py-4 sm:px-6">
        <div className="relative">
          <Search size={20} strokeWidth={1.5} aria-hidden className="pointer-events-none absolute left-3 top-3" />
          <Input
            type="search"
            aria-label={t('Find a product')}
            autoComplete="off"
            placeholder={t('Name or reference')}
            className="pl-10"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setLimit(SHOWN);
            }}
          />
        </div>
        <TypeButtons
          types={types}
          value={type}
          onChange={(next) => {
            setType(next);
            setLimit(SHOWN);
          }}
        />
      </div>
      {/* Starts again from the top when what is shown changes. */}
      <DrawerBody key={`${typed}|${type}`} className="py-0 pb-5 sm:pb-5">
        {total === 0 && (
          <p role="status" className="py-5">
            {t('No product matches.')}
          </p>
        )}
        {groups.map((group) => {
          const shown = group.products.slice(0, Math.max(0, room));
          room -= shown.length;
          if (shown.length === 0) return null;
          return (
            <section key={group.title} aria-label={group.title || t('Products')}>
              {group.title && <h3 className="type-label sticky top-0 z-10 border-b border-border-strong bg-bg-surface pb-2 pt-5">{group.title}</h3>}
              <ul className="divide-y">
                {shown.map((product) => {
                  const inSale = quantityOf(product.id);
                  const canAdd = inSale < mostOf(product);
                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        // Not `disabled`: the last piece was just added here, and the keyboard would lose its place.
                        aria-disabled={!canAdd}
                        onClick={() => canAdd && onPick(product)}
                        className={cn('flex min-h-[60px] w-full items-center py-2 focus-visible:-outline-offset-2', canAdd ? 'hover:bg-bg-panel' : 'cursor-not-allowed')}
                      >
                        <ProductRow product={product} typed={typed} inSale={inSale} hideType={!typed} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {total > limit && (
          <Button variant="secondary" className="mt-4 w-full" onClick={() => setLimit(limit + SHOWN)}>
            {t('Show more')}
          </Button>
        )}
      </DrawerBody>
    </>
  );
}
