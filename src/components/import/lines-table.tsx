import { useEffect, useRef } from 'react';
import { type CheckedLine, FIELDS, type ImportField, type LineProblem } from '../../lib/import';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Button, Input, TableBox, Tag, type Tone } from '../ui';

export const fieldLabels = (): Record<ImportField, string> => ({
  name: t('Name'),
  reference: t('Reference'),
  barcode: t('Barcode'),
  category: t('Type'),
  cost: t('Buying price'),
  price: t('Selling price'),
  quantity: t('Quantity'),
});

const problemLabels = (): Record<LineProblem, string> => ({
  noName: t('Name missing'),
  noPrice: t('Price missing'),
  badPrice: t('Unreadable price'),
  badQuantity: t('Unreadable quantity'),
  badBarcode: t('Unreadable code'),
  duplicate: t('Twice in the list'),
  otherProduct: t('Reference already used'),
});

function status({ status, problem }: CheckedLine): [Tone, string] {
  if (problem) return ['red', problemLabels()[problem]];
  if (status === 'existing') return ['grey', t('Already there')];
  if (status === 'loss') return ['amber', t('Sold at a loss')];
  if (status === 'new') return ['green', t('New')];
  return ['grey', t('Empty')];
}

const WIDTHS: Record<ImportField, string> = { name: 'w-[19%]', reference: 'w-[11%]', barcode: 'w-[14%]', category: 'w-[12%]', cost: 'w-[8.5%]', price: 'w-[8.5%]', quantity: 'w-[8%]' };
const isNumber = (field: ImportField) => field === 'cost' || field === 'price' || field === 'quantity';

interface LinesTableProps {
  rows: CheckedLine[];
  /** The line to put the cursor in, once it is on screen. */
  focusId: number | null;
  onEdit: (id: number, field: ImportField, value: string) => void;
  onRemove: (id: number) => void;
  /** Enter on the last line. */
  onNext: () => void;
}

export function LinesTable({ rows, focusId, onEdit, onRemove, onNext }: LinesTableProps) {
  const table = useRef<HTMLTableElement>(null);
  useEffect(() => {
    if (focusId !== null) table.current?.querySelector<HTMLInputElement>(`[data-cell="${focusId}-name"]`)?.focus();
  }, [focusId]);

  const labels = fieldLabels();
  // As in Excel, Enter goes to the line below. Barcode readers end each code with Enter.
  const goDown = (index: number, field: ImportField) => {
    const next = rows[index + 1];
    if (next) table.current?.querySelector<HTMLInputElement>(`[data-cell="${next.line.id}-${field}"]`)?.focus();
    else onNext();
  };

  return (
    <TableBox label={t('Lines of the list')} minWidth={1040}>
      <table ref={table} className="data-table table-fixed">
        <thead>
          <tr>
            {FIELDS.map((field) => (
              <th key={field} scope="col" className={cn(WIDTHS[field], isNumber(field) && 'num')}>
                {field === 'cost' ? t('Buying') : field === 'price' ? t('Selling') : labels[field]}
              </th>
            ))}
            <th scope="col" className="w-[12%]">{t('State')}</th>
            <th scope="col" className="relative w-[7%]">
              <span className="sr-only">{t('Remove')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const { line } = row;
            const [tone, label] = status(row);
            const name = line.name.trim() || t('unnamed line');
            return (
              <tr key={line.id}>
                {FIELDS.map((field) => (
                  <td key={field} className="!px-1.5 !py-2">
                    <Input
                      data-cell={`${line.id}-${field}`}
                      aria-label={`${labels[field]}, ${name}`}
                      aria-invalid={row.field === field || undefined}
                      aria-describedby={row.field === field ? `line-${line.id}-state` : undefined}
                      inputMode={isNumber(field) ? 'decimal' : undefined}
                      autoComplete="off"
                      value={line[field]}
                      placeholder={field === 'reference' ? row.reference : undefined}
                      onChange={(e) => onEdit(line.id, field, field === 'reference' ? e.target.value.toUpperCase() : e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        goDown(index, field);
                      }}
                      className={cn('px-2 text-sm', isNumber(field) && 'text-right')}
                    />
                  </td>
                ))}
                <td className="!py-2 !pl-3 !pr-1.5" id={`line-${line.id}-state`}>
                  <Tag tone={tone} className="whitespace-normal">{label}</Tag>
                </td>
                <td className="!px-1.5 !py-2">
                  <Button variant="ghost" size="sm" aria-label={t('Remove {name}', { name })} onClick={() => onRemove(line.id)} className="px-1 font-normal text-text-tertiary">
                    {t('Remove')}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableBox>
  );
}
