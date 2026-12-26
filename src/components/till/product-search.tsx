import { Plus, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { mostOf } from '../../lib/cart';
import { quantity } from '../../lib/documents';
import { type ProductFinder, typedParts, typesOf } from '../../lib/find-product';
import { amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { Input, Tag } from '../ui';

/** More rows than this and typing one more letter is quicker than scrolling. */
const SHOWN = 50;
/** Beyond this many types, only the biggest ones have their button here; the drawer has them all. */
const TYPES = 8;

/** A finger, not a mouse: giving the focus back would open the keyboard over the sale. */
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

interface ProductSearchProps {
  products: Product[];
  /** From productFinder. */
  find: ProductFinder<Product>;
  /** The very piece this serial number, or a part of it, stands for. */
  pieceFor: (typed: string) => { product: Product; serial: string } | undefined;
  quantityOf: (productId: string) => number;
  onPick: (product: Product) => void;
  /** A serial number, or a code no product has. Resolves to false when nothing was added: the text then comes back. */
  onEnter: (text: string) => boolean | Promise<boolean>;
  /** Something that is not in the products, to add with its price. */
  onFree: (name: string) => void;
  inputRef: React.RefObject<HTMLInputElement>;
  loading?: boolean;
  /** Beside the field: the scan button. */
  action?: React.ReactNode;
}

/** Type a few letters, or tap a type, then choose: arrows and Enter, or a tap. */
export function ProductSearch({ products, find, pieceFor, quantityOf, onPick, onEnter, onFree, inputRef, loading, action }: ProductSearchProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [type, setType] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);

  const typed = text.trim();
  const piece = typed ? pieceFor(typed) : undefined;
  const types = useMemo(() => biggestTypes(products), [products]);
  const { found, guess, ofType } = useMemo(() => {
    const exact = find(typed);
    const all = exact.length > 0 ? exact : find.near(typed);
    const inType = type ? all.filter((product) => product.category === type) : all;
    // The type chosen before is no reason to say that a product does not exist.
    const ofType = !typed || inType.length > 0;
    return { found: ofType ? inType : all, guess: exact.length === 0, ofType };
  }, [find, typed, type]);
  const results = piece ? [piece.product] : found.slice(0, SHOWN);
  /** Nothing has everything that was typed. The list then only shows what comes close, and Enter chooses none of it. */
  const nothing = !piece && (guess || results.length === 0);
  const isBarcode = /^\d{6,}$/.test(typed);
  // Serial numbers have letters too: "TEL-26-0012".
  const isCode = isBarcode || /^(?=.*\d)\S{5,}$/.test(typed);
  const canAddFree = nothing && Boolean(typed) && !loading && !isCode;
  const shown = open && Boolean(typed || type);
  const count = results.length + Number(canAddFree);
  const active = nothing && at === 0 ? -1 : Math.min(nothing ? at - 1 : at, count - 1);

  const show = (next: boolean) => {
    setOpen(next);
    setAt(0);
    if (!next) setType('');
  };
  const clear = () => {
    setText('');
    show(false);
  };
  /** Ready for the next product. */
  const done = () => {
    clear();
    if (isTouch()) inputRef.current?.blur();
    else inputRef.current?.focus();
  };

  const readCode = async (code = typed) => {
    // Emptied at once: a barcode reader may already be sending the next code.
    done();
    if (await onEnter(code)) return;
    if (inputRef.current?.value) return;
    // The list stays closed: it would cover the message that says what is wrong.
    setText(typed);
    // The next code replaces this one.
    requestAnimationFrame(() => inputRef.current?.select());
  };
  const pick = (product: Product) => {
    if (piece) return void readCode(piece.serial);
    done();
    onPick(product);
  };
  const addFree = () => {
    clear();
    onFree(typed);
  };
  const enter = () => {
    if (loading) return;
    // A barcode nobody has must not add a product whose own only looks like it.
    const exact = piece || found.some((product) => product.barcode === typed || product.reference?.toLowerCase() === typed.toLowerCase());
    if (isBarcode && !exact) void readCode();
    else if (results[active] && (shown || typed)) pick(results[active]);
    else if (isCode) void readCode();
    else if (canAddFree && (active >= 0 || results.length === 0)) addFree();
  };
  const move = (step: number) => {
    if (!shown) show(true);
    else if (nothing) setAt(((Math.max(active, step > 0 ? -1 : 0) + step + count) % count) + 1);
    else if (count > 0) setAt((active + step + count) % count);
  };

  // A tap beside closes the list. Losing the focus is not enough: on a phone that also happens when the keyboard is put away.
  useEffect(() => {
    if (!shown) return;
    const press = (e: PointerEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      setOpen(false);
      setType('');
    };
    document.addEventListener('pointerdown', press);
    return () => document.removeEventListener('pointerdown', press);
  }, [shown]);

  return (
    <div
      ref={box}
      className="relative flex flex-col gap-3"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <div className="flex gap-3">
        <div className="relative min-w-0 flex-1">
          <Search size={20} strokeWidth={1.5} aria-hidden className="pointer-events-none absolute left-4 top-[18px]" />
          <Input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t('Find a product')}
            aria-expanded={shown}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={t('Name or serial no.')}
            className="min-h-14 text-ellipsis pl-12 pr-14 sm:text-lg"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setAt(0);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'ArrowDown') move(1);
              else if (e.key === 'ArrowUp') move(-1);
              else if (e.key === 'Enter') enter();
              else if (e.key === 'Escape' && shown) show(false);
              else return;
              e.preventDefault();
            }}
          />
          {text && (
            <button
              type="button"
              aria-label={t('Clear the search')}
              onClick={() => {
                clear();
                inputRef.current?.focus();
              }}
              className="absolute right-1.5 top-1.5 flex size-11 items-center justify-center hover:bg-bg-surface-2"
            >
              <X size={20} strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </div>
        {action}
      </div>

      <TypeButtons
        types={types}
        value={ofType ? type : ''}
        onChange={(next) => {
          // What was typed is not of this type: the tap asks to see the type.
          if (next && ![...find(typed)].some((product) => product.category === next)) setText('');
          setType(next);
          setOpen(true);
          setAt(0);
          if (!isTouch()) inputRef.current?.focus();
        }}
      />

      {shown && (
        <div
          // A press on the list must not take the focus from the field.
          onMouseDown={(e) => e.preventDefault()}
          ref={fit}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-[480px] overflow-y-auto overscroll-contain border border-border-strong bg-bg-surface"
        >
          {nothing && (
            <p role="status" className="px-4 py-3">
              {loading ? t('Loading…') : t('No product for “{text}”.', { text: typed })}
              {results.length > 0 && ` ${t('These come close:')}`}
            </p>
          )}
          <div id={`${id}-list`} role="listbox" tabIndex={-1} aria-label={t('Products')} className="divide-y">
            {results.map((product, i) => (
              <Option key={product.id} id={`${id}-${i}`} active={i === active} onChoose={() => pick(product)} onPoint={() => i !== active && setAt(nothing ? i + 1 : i)}>
                <ProductRow product={product} typed={typed} serial={piece?.serial} inSale={quantityOf(product.id)} />
              </Option>
            ))}
            {canAddFree && (
              <Option id={`${id}-${results.length}`} active={active === results.length} onChoose={addFree} onPoint={() => active !== results.length && setAt(count)}>
                <span className="flex min-w-0 items-center gap-3 font-semibold text-accent">
                  <Plus size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">{t('Add “{text}” with its price', { text: typed })}</span>
                </span>
              </Option>
            )}
          </div>
          {!piece && found.length > SHOWN && (
            <p className="type-small border-t px-4 py-3 text-text-tertiary">{t('Type more letters to see the other products.')}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** The list ends above the bottom of the page, and above the keyboard of a phone. */
function fit(list: HTMLDivElement | null) {
  if (!list) return;
  const page = document.getElementById('content')?.getBoundingClientRect().bottom ?? window.innerHeight;
  const bottom = Math.min(page, window.visualViewport?.height ?? page);
  list.style.maxHeight = `${Math.min(480, Math.max(180, bottom - list.getBoundingClientRect().top - 8))}px`;
}

interface OptionProps {
  id: string;
  active: boolean;
  onChoose: () => void;
  onPoint?: () => void;
  children: React.ReactNode;
}

function Option({ id, active, onChoose, onPoint, children }: OptionProps) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field handles the keys
    <div
      ref={row}
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      onClick={onChoose}
      onMouseMove={onPoint}
      className={cn('flex min-h-[60px] cursor-pointer items-center px-4 py-2', active && 'bg-accent-soft outline outline-2 -outline-offset-2 outline-accent')}
    >
      {children}
    </div>
  );
}

/** The types with the most products, in alphabetical order. */
function biggestTypes(products: Product[]): string[] {
  const sizes = new Map<string, number>();
  for (const { category } of products) if (category) sizes.set(category, (sizes.get(category) ?? 0) + 1);
  const all = typesOf(products);
  const kept = new Set([...all].sort((a, b) => sizes.get(b)! - sizes.get(a)!).slice(0, TYPES));
  return all.filter((type) => kept.has(type));
}

/** One tap shows the products of a type, a second one lets go of it. On a phone they are on one line that slides. */
export function TypeButtons({ types, value, onChange }: { types: string[]; value: string; onChange: (type: string) => void }) {
  if (types.length < 2) return null;
  return (
    <div role="group" aria-label={t('Type')} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 min-[1200px]:flex-wrap">
      {types.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={type === value}
          onClick={() => onChange(type === value ? '' : type)}
          className={cn(
            'min-h-11 shrink-0 border px-3 text-sm transition-colors focus-visible:-outline-offset-2',
            type === value ? 'border-accent bg-accent-soft font-semibold text-accent' : 'bg-bg-surface hover:bg-bg-surface-2',
          )}
        >
          {type}
        </button>
      ))}
    </div>
  );
}

interface ProductRowProps {
  product: Product;
  /** Shown in bold in the name. */
  typed?: string;
  serial?: string;
  inSale: number;
  /** Left out where the type is already the title of the list. */
  hideType?: boolean;
}

/** Name, type, what is left and price, as in every list of products to sell. */
export function ProductRow({ product, typed = '', serial, inSale, hideType }: ProductRowProps) {
  const soldOut = mostOf(product) <= 0;
  const left = soldOut ? t('Out of stock') : t('{count} left', { count: quantity(mostOf(product)) });
  const under = serial ? t('No. {number}', { number: serial }) : hideType ? null : product.category;
  return (
    <span className={cn('grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-left sm:grid-cols-[minmax(0,1fr)_72px_84px] sm:gap-x-4', soldOut && 'text-text-tertiary')}>
      <span className="min-w-0">
        <span className="block break-words">
          {typedParts(product.name, typed).map((part, i) =>
            // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one name, always in the same order
            part.typed ? <b key={i} className="font-semibold">{part.text}</b> : part.text,
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-text-tertiary">
          {under && <span className={serial ? 'type-mono' : 'type-small'}>{under}</span>}
          {/* On a phone the names need the whole width. */}
          <span className="type-small sm:hidden">{left}</span>
          {inSale > 0 && <Tag tone="green">{t('{count} in the sale', { count: quantity(inSale) })}</Tag>}
        </span>
      </span>
      <span className="type-small hidden whitespace-nowrap text-text-tertiary sm:block">{left}</span>
      <span className="type-mono text-right text-[15px]">{amount(product.price)}</span>
    </span>
  );
}
