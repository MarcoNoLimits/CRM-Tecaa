import { useSaveSupplier, useSuppliers } from '../../hooks/use-shop';
import { NEW } from './draft';

/** The suppliers to choose from, and `resolve`, which creates the new one when a name was typed. */
export function useSupplierChoice() {
  const { data: suppliers } = useSuppliers();
  const save = useSaveSupplier();

  const resolve = async (choice: string, newName: string): Promise<string | null> => {
    if (choice !== NEW) return choice || null;
    const name = newName.trim();
    if (!name) return null;
    const known = suppliers?.find((supplier) => supplier.name.toLowerCase() === name.toLowerCase());
    if (known) return known.id;
    try {
      return (await save.mutateAsync({ name })).id;
    } catch (error) {
      throw (error as { code?: string }).code === '23505' ? new Error('This supplier already exists') : error;
    }
  };

  return { options: (suppliers ?? []).map(({ id, name }) => ({ value: id, label: name })), resolve };
}
