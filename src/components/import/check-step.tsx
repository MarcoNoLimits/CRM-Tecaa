import { useMemo, useState } from 'react';
import { Plus, ScanBarcode } from 'lucide-react';
import type { ImportRow } from '../../hooks/use-shop';
import {
  changeColumn,
  checkLines,
  type Columns,
  emptyLine,
  type ImportField,
  isBrokenBarcode,
  type KnownProduct,
  type Line,
  type ProductList,
  rowsToSave,
} from '../../lib/import';
import { t } from '../../lib/i18n';
import { Scanner } from '../shop/scanner';
import { Button, Message, Segmented, StatRow } from '../ui';
import { ColumnPicker } from './column-picker';
import { LinesTable } from './lines-table';

const PAGE = 50;
type Tab = 'all' | 'fix' | 'existing';

export interface Draft {
  name: string;
  /** Null for a table filled in by hand. */
  list: ProductList | null;
  columns: Columns | null;
  lines: Line[];
}

interface CheckStepProps {
  draft: Draft;
  onDraft: (draft: Draft) => void;
  products: KnownProduct[];
  currency: string;
  saving: boolean;
  error: string | null;
  onSave: (rows: ImportRow[], skipped: number) => void;
  onRestart: () => void;
}

/** Step 2: correct the lines, then save them. */
export function CheckStep({ draft, onDraft, products, currency, saving, error, onSave, onRestart }: CheckStepProps) {
  const { lines, list, columns } = draft;
  const [tab, setTab] = useState<Tab>('all');
  // Fixed when the tab is opened, so a line doesn't vanish while it is being corrected.
  const [tabIds, setTabIds] = useState<Set<number>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [updatePrices, setUpdatePrices] = useState(true);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);

  const checked = useMemo(() => checkLines(lines, products, currency), [lines, products, currency]);
  const toFix = checked.filter((c) => c.status === 'fix');
  const existing = checked.filter((c) => c.status === 'existing');
  const added = checked.filter((c) => c.status === 'new' || c.status === 'loss').length;
  const rows = rowsToSave(checked, updatePrices);
  const updated = rows.length - added;
  const shown = tab === 'all' ? checked : checked.filter((c) => tabIds.has(c.line.id));

  const setLines = (next: Line[]) => onDraft({ ...draft, lines: next });
  const openTab = (next: Tab) => {
    setTab(next);
    setTabIds(new Set((next === 'fix' ? toFix : existing).map((c) => c.line.id)));
    setLimit(PAGE);
  };
  const addLine = (values: Partial<Line> = {}) => {
    const id = Math.max(-1, ...lines.map((line) => line.id)) + 1;
    // At the end of what is on screen, which is not the end of a long list.
    const at = Math.min(lines.length, tab === 'all' ? limit : PAGE);
    setLines([...lines.slice(0, at), { ...emptyLine(id), ...values }, ...lines.slice(at)]);
    setTab('all');
    setLimit(at + PAGE);
    setFocusId(id);
  };
  const addCode = (barcode: string) => {
    setScanning(false);
    const known = lines.find((line) => line.barcode.trim() === barcode);
    const free = known ?? checked.find((c) => c.status === 'empty')?.line;
    if (!free) return addLine({ barcode });
    setLines(lines.map((line) => (line === free ? { ...line, barcode } : line)));
    setTab('all');
    setFocusId(free.id);
  };

  const notes = [
    updated > 0 && t('{count} price will be updated|{count} prices will be updated', { count: updated }),
    toFix.length > 0 && t('{count} line to correct will not be added|{count} lines to correct will not be added', { count: toFix.length }),
    rows.length === 0 && updatePrices && existing.length > 0 && t('These products already have these prices'),
  ].filter(Boolean);

  return (
    <>
      <h2 tabIndex={-1} data-focus-first className="sr-only">
        {t('Check your list')}
      </h2>
      <StatRow
        label={t('Summary')}
        stats={[
          { label: t('New products'), value: <span className="text-success">{added}</span> },
          { label: t('Already in your products'), value: existing.length },
          { label: t('To correct'), value: toFix.length, tone: toFix.length ? 'error' : undefined },
        ]}
      />

      {list && columns && (
        <ColumnPicker
          list={list}
          columns={columns}
          onChange={(field: ImportField, column) =>
            onDraft({ ...draft, columns: { ...columns, [field]: column }, lines: changeColumn(lines, list, field, column, currency) })
          }
        />
      )}

      {toFix.some((c) => c.problem === 'badBarcode' && isBrokenBarcode(c.line.barcode.trim())) && (
        <Message tone="warning">
          {t('Excel shortened some barcodes and their digits are lost. Type or scan them again, or in Excel set that column to Text and export the list again.')}
        </Message>
      )}

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <Segmented
          label={t('Lines to show')}
          className="w-full max-w-[460px]"
          columns={3}
          value={tab}
          onChange={openTab}
          options={[
            { value: 'all', label: t('All ({count})', { count: checked.length }) },
            { value: 'fix', label: t('To correct ({count})', { count: toFix.length }) },
            { value: 'existing', label: t('Already there ({count})', { count: existing.length }) },
          ]}
        />
        {existing.length > 0 && (
          <div className="flex w-full max-w-[460px] flex-col gap-2">
            <p className="type-small">{t('For the products you already have (their stock does not change)')}</p>
            <Segmented
              label={t('Products you already have')}
              columns={2}
              value={updatePrices ? 'update' : 'keep'}
              onChange={(choice) => setUpdatePrices(choice === 'update')}
              options={[
                { value: 'update', label: t('Update the price') },
                { value: 'keep', label: t('Change nothing') },
              ]}
            />
          </div>
        )}
      </div>

      {shown.length > 0 ? (
        <LinesTable
          rows={shown.slice(0, limit)}
          focusId={focusId}
          onEdit={(id, field, value) => setLines(lines.map((line) => (line.id === id ? { ...line, [field]: value } : line)))}
          onRemove={(id) => setLines(lines.filter((line) => line.id !== id))}
          onNext={() => tab === 'all' && shown.length <= limit && addLine()}
        />
      ) : (
        <p className="border p-4 text-text-tertiary sm:p-6">{tab === 'fix' ? t('Nothing to correct.') : t('No line here.')}</p>
      )}
      {shown.length > limit && (
        <div className="flex flex-wrap items-center gap-4">
          <p className="type-small text-text-tertiary">{t('First {shown} lines of {total}.', { shown: limit, total: shown.length })}</p>
          <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
            {t('Show more')}
          </Button>
        </div>
      )}

      {error && <Message tone="error">{error}</Message>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" disabled={saving} onClick={() => addLine()}>
            <Plus size={20} strokeWidth={1.5} aria-hidden />
            {t('Add a line')}
          </Button>
          <Button variant="secondary" disabled={saving} onClick={() => setScanning(true)}>
            <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
            {t('Scan')}
          </Button>
          <Button variant="ghost" disabled={saving} onClick={onRestart}>
            {t('Change the list')}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3 max-sm:w-full sm:ml-auto">
          {notes.length > 0 && <p className="type-small text-text-tertiary">{notes.join('. ')}.</p>}
          <Button size="lg" className="min-w-[260px] max-sm:w-full" disabled={!rows.length} isLoading={saving} onClick={() => onSave(rows, toFix.length)}>
            {added
              ? t('Add {count} product|Add {count} products', { count: added })
              : updated
                ? t('Update {count} price|Update {count} prices', { count: updated })
                : t('Add the products')}
          </Button>
        </div>
      </div>
      {scanning && <Scanner onCode={addCode} onClose={() => setScanning(false)} />}
    </>
  );
}
