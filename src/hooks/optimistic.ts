import type { QueryClient } from '@tanstack/react-query';

type Row = { id: string };

/**
 * Shows a change to one row at once, in every cached list and detail of a table (`null` removes the row).
 * Returns what puts everything back. The app reloads all data after each change, see main.tsx.
 */
export async function patchCached(client: QueryClient, table: string, id: string, change: object | null) {
  const filter = { queryKey: [table] };
  await client.cancelQueries(filter);
  const before = client.getQueriesData(filter);
  const patch = (row: Row) => (row.id === id && change ? { ...row, ...change } : row);
  client.setQueriesData(filter, (old: Row[] | Row | undefined) => {
    if (Array.isArray(old)) return change ? old.map(patch) : old.filter((row) => row.id !== id);
    return old && patch(old);
  });
  return () => {
    for (const [key, data] of before) client.setQueryData(key, data);
  };
}
