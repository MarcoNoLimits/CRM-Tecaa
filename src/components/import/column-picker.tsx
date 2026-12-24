import { type Columns, FIELDS, type ImportField, type ProductList } from '../../lib/import';
import { t } from '../../lib/i18n';
import { Field, NativeSelect } from '../ui';
import { fieldLabels } from './lines-table';

/** Which column of the list fills each field. */
export function ColumnPicker({ list, columns, onChange }: { list: ProductList; columns: Columns; onChange: (field: ImportField, column: number | null) => void }) {
  const labels = fieldLabels();
  const missing = FIELDS.filter((field) => columns[field] === null).map((field) => labels[field].toLowerCase());
  // Without a title, the first value says what a column is.
  const titles = list.titles.map((title, i) => {
    if (title) return title;
    const sample = list.lines.find((line) => line[i])?.[i];
    return sample ? t('Column {number} ({sample})', { number: i + 1, sample }) : t('Column {number}', { number: i + 1 });
  });

  return (
    <section className="flex flex-col gap-4 border bg-bg-panel px-4 py-5 sm:px-6">
      <div>
        <h2 className="type-label">{t('Your columns')}</h2>
        <p className="type-small text-text-tertiary">
          {missing.length
            ? t('Not found: {columns}. Choose the column if there is one.', { columns: missing.join(', ') })
            : t('Every column was recognised. Change them if needed.')}
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-4">
        {FIELDS.map((field) => (
          <Field
            key={field}
            label={labels[field]}
            quiet
            error={(field === 'name' || field === 'price') && columns[field] === null && t('Choose a column.')}
          >
            <NativeSelect
              value={columns[field] ?? ''}
              onChange={(e) => onChange(field, e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">{t('No column')}</option>
              {titles.map((title, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a column is its position
                <option key={i} value={i}>
                  {title}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ))}
      </div>
    </section>
  );
}
