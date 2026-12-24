import * as Dialog from '@radix-ui/react-dialog';
import { Activity, Building2, ListChecks, type LucideIcon, Plus, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompanies } from '../../hooks/use-companies';
import { useContacts } from '../../hooks/use-contacts';
import { useDeals } from '../../hooks/use-deals';
import { useDebounce } from '../../hooks/use-debounce';
import { useDocuments, useProducts } from '../../hooks/use-shop';
import { documentName, fullName } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { useUIStore } from '../../stores/ui-store';
import { EVERYDAY, MAIN, MORE } from '../layout/menu';
import { matches } from '../layout/search-match';
import { Message } from './message';
import { focusPage, useReturnFocus } from './return-focus';

interface Result {
  id: string;
  label: string;
  detail?: string | null;
  icon: LucideIcon;
  run: () => void;
}
type Group = { name: string; results: Result[] };

const PER_GROUP = 5;
const [, , PRODUCTS, DOCUMENTS] = EVERYDAY;
const CUSTOMERS = MAIN[4];
const LEADS = MAIN[5];

/** The search over the whole app: Ctrl K, or the field in the top bar. */
export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen } = useUIStore();
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const chosen = useRef(false);
  const close = () => setCommandPaletteOpen(false);

  return (
    <Dialog.Root open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            chosen.current = false;
          }}
          onCloseAutoFocus={(event) => {
            if (!chosen.current) return onCloseAutoFocus(event);
            event.preventDefault();
            focusPage();
          }}
          className={cn(
            'fixed inset-0 z-50 flex flex-col bg-bg-surface',
            'sm:inset-auto sm:left-1/2 sm:top-[10vh] sm:max-h-[75vh] sm:w-full sm:max-w-xl sm:-translate-x-1/2 sm:border',
          )}
        >
          {remember}
          <Dialog.Title className="sr-only">{t('Quick search')}</Dialog.Title>
          <SearchResults
            onChoose={(result) => {
              chosen.current = true;
              close();
              result.run();
            }}
          />
          <Dialog.Close
            aria-label={t('Close')}
            className="absolute right-1.5 top-1.5 flex size-11 items-center justify-center hover:bg-bg-surface-2"
          >
            <X size={20} strokeWidth={1.5} aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Only on the page while the search is open, so nothing is loaded before and each search starts empty. */
function SearchResults({ onChoose }: { onChoose: (result: Result) => void }) {
  const [typed, setTyped] = useState('');
  const query = typed.trim();
  const { groups, isLoading, isError } = useSearch(query);
  const results = groups.flatMap((group) => group.results);

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = results.find((result) => result.id === activeId) ?? results[0];
  const listId = useId();
  const optionId = (result: Result) => `${listId}-${result.id}`;
  const activeOption = active && optionId(active);

  useEffect(() => {
    if (activeOption) document.getElementById(activeOption)?.scrollIntoView({ block: 'nearest' });
  }, [activeOption]);

  const press = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || !active) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setActiveId(results[(results.indexOf(active) + step + results.length) % results.length].id);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onChoose(active);
    }
  };

  const status = isLoading
    ? t('Searching…')
    : results.length === 0
      ? t('Nothing found for "{text}". Check the spelling, or type less of it.', { text: query })
      : null;

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b pl-4 pr-14 focus-within:border-accent">
        <Search size={20} strokeWidth={1.5} className="shrink-0 text-text-tertiary" aria-hidden />
        <input
          role="combobox"
          aria-label={t('Search')}
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption}
          autoComplete="off"
          spellCheck={false}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setActiveId(null);
          }}
          onKeyDown={press}
          placeholder={t('Customer, product, invoice no.…')}
          className="h-14 min-w-0 flex-1 bg-transparent placeholder:text-text-tertiary focus-visible:outline-none"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div id={listId} role="listbox" tabIndex={-1} aria-label={t('Results')}>
          {groups.map(({ name, results: found }) => (
            <div key={name} role="group" aria-label={name} className="border-b py-2 last:border-b-0">
              <p aria-hidden className="type-small px-4 py-1 text-text-tertiary">
                {name}
              </p>
              {found.map((result) => (
                <button
                  key={result.id}
                  id={optionId(result)}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={result === active}
                  // Moving, not entering: a list that scrolls under a still mouse keeps its choice.
                  onMouseMove={() => setActiveId(result.id)}
                  onClick={() => onChoose(result)}
                  className={cn('flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left', result === active && 'bg-accent-soft outline outline-2 -outline-offset-2 outline-accent')}
                >
                  <result.icon size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
                  {/* One under the other on a phone, where a document's number would be cut. */}
                  <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
                    <span className="truncate sm:min-w-0 sm:flex-1">{result.label}</span>
                    {result.detail && <span className="type-small truncate text-text-tertiary sm:max-w-[45%] sm:shrink-0">{result.detail}</span>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <p role="status" className={status ? 'p-4 text-text-tertiary' : 'sr-only'}>
          {status ?? (query && t('{count} result|{count} results', { count: results.length }))}
        </p>
        {isError && (
          <Message tone="error" className="type-small">
            {t('Some results are missing. Check your connection.')}
          </Message>
        )}
      </div>
    </>
  );
}

function useSearch(query: string): { groups: Group[]; isLoading: boolean; isError: boolean } {
  const navigate = useNavigate();
  const openDrawer = useUIStore((state) => state.openDrawer);
  const contacts = useContacts();
  const companies = useCompanies();
  const products = useProducts();
  const deals = useDeals();
  // Documents are searched by the database: there are too many to have them all here.
  const settled = useDebounce(query);
  const documents = useDocuments({ search: settled, limit: PER_GROUP });
  const documentsReady = settled === query && !documents.isPlaceholderData;

  const go = (path: string) => () => navigate(path);
  const pages = [...MAIN, ...MORE].map(({ icon, label, path }) => ({ id: path, label: t(label), icon, run: go(path) }));
  const actions: Result[] = [
    { id: 'new-contact', label: t('New customer'), icon: Plus, run: () => openDrawer('contact') },
    { id: 'new-company', label: t('New company'), icon: Building2, run: () => openDrawer('company') },
    { id: 'new-deal', label: t('New lead'), icon: LEADS.icon, run: () => openDrawer('deal') },
    { id: 'new-task', label: t('New task'), icon: ListChecks, run: () => openDrawer('task') },
    { id: 'log-activity', label: t('Log an activity'), icon: Activity, run: () => openDrawer('activity') },
  ];
  if (!query) {
    return {
      groups: [
        { name: t('Pages'), results: pages },
        { name: t('Add'), results: actions },
      ],
      isLoading: false,
      isError: false,
    };
  }

  const pick = <T,>(rows: T[] | undefined, texts: (row: T) => Array<string | null | undefined>, result: (row: T) => Result) =>
    (rows ?? [])
      .filter((row) => matches(query, ...texts(row)))
      .slice(0, PER_GROUP)
      .map(result);

  const groups: Group[] = [
    {
      name: t('Customers'),
      results: pick(
        contacts.data,
        (c) => [c.first_name, c.last_name, c.phone, c.email, c.companies?.name],
        (c) => ({ id: c.id, label: fullName(c), detail: c.companies?.name ?? c.phone, icon: CUSTOMERS.icon, run: go(`/contacts/${c.id}`) }),
      ),
    },
    {
      name: t('Companies'),
      results: pick(
        companies.data,
        (c) => [c.name, c.phone],
        (c) => ({ id: c.id, label: c.name, detail: c.phone, icon: Building2, run: go(`/companies/${c.id}`) }),
      ),
    },
    {
      name: t('Products'),
      results: pick(
        products.data,
        (p) => [p.name, p.reference, p.barcode, p.brand],
        (p) => ({ id: p.id, label: p.name, detail: money(p.price), icon: PRODUCTS.icon, run: go(`/products/${p.id}`) }),
      ),
    },
    {
      name: t('Documents'),
      results: (documentsReady ? (documents.data ?? []) : []).map((doc) => ({
        id: doc.id,
        label: documentName(doc),
        detail: doc.customer_name ?? t('Walk-in customer'),
        icon: DOCUMENTS.icon,
        run: go(`/documents/${doc.id}`),
      })),
    },
    {
      name: t('Leads'),
      results: pick(
        deals.data,
        (d) => [d.title, d.contacts && fullName(d.contacts), d.companies?.name],
        (d) => ({
          id: d.id,
          label: d.title,
          detail: d.companies?.name ?? (d.contacts && fullName(d.contacts)),
          icon: LEADS.icon,
          run: () => {
            navigate('/pipeline');
            openDrawer('deal', d.id);
          },
        }),
      ),
    },
    { name: t('Pages'), results: pages.filter((page) => matches(query, page.label)) },
    { name: t('Add'), results: actions.filter((action) => matches(query, action.label)) },
  ];
  const lists = [contacts, companies, products, deals, documents];
  return {
    groups: groups.filter((group) => group.results.length > 0),
    isLoading: lists.some((list) => list.isLoading) || (!documentsReady && !documents.isError),
    isError: lists.some((list) => list.isError && !list.data) || documents.isError,
  };
}
