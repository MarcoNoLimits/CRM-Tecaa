import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Field, Input, NativeSelect } from '../ui';
import { NEW } from './draft';

interface ListOrNewProps {
  label: string;
  /** The first choice: 'Aucun fournisseur'. */
  none: string;
  /** The last choice, which opens a field for the new name. */
  add: string;
  /** Label of that field. */
  newLabel: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  newName: string;
  onNewName: (name: string) => void;
  /** The label is already on screen, beside the list. */
  hideLabel?: boolean;
  className?: string;
}

/** A list to choose from, whose last choice adds something that is not in it yet. */
export function ListOrNew({ label, none, add, newLabel, options, value, onChange, newName, onNewName, hideLabel, className }: ListOrNewProps) {
  const list = (
    <NativeSelect aria-label={hideLabel ? label : undefined} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{none}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
      <option value={NEW}>{add}</option>
    </NativeSelect>
  );
  return (
    <div className={cn('flex min-w-0 flex-col gap-3', className)}>
      {hideLabel ? list : <Field label={label}>{list}</Field>}
      {value === NEW && (
        <Field label={newLabel} quiet>
          <Input value={newName} onChange={(e) => onNewName(e.target.value)} />
        </Field>
      )}
    </div>
  );
}

/** The texts of the supplier list, the same in the form and on the product's page. */
export const supplierTexts = () => ({
  label: t('Supplier'),
  none: t('No supplier chosen'),
  add: t('Add a supplier'),
  newLabel: t('Name of the new supplier'),
});
