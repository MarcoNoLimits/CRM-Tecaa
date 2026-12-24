import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { SaveError } from '../components/shop/save-error';
import { type NewDocument, useCreateDocument } from './use-shop';

const answers = vi.hoisted(() => ({ rpc: { data: 'doc-1', error: null } as { data: string | null; error: Error | null } }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async () => answers.rpc,
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: new TypeError('Failed to fetch') }) }) }) }),
  },
}));

function Sale() {
  const { mutate, error } = useCreateDocument();
  return (
    <>
      <button type="button" onClick={() => mutate({ p_id: 'doc-1', p_type: 'invoice', p_items: [] } satisfies NewDocument)}>
        Send
      </button>
      {error && <SaveError error={error} id="doc-1" />}
    </>
  );
}
const send = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Sale />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  screen.getByText('Send').click();
  await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  return screen.getByRole('alert').textContent;
};

it('says a sale is saved when only showing it failed, and opens it', async () => {
  expect(await send()).toContain('C’est enregistré');
  expect(screen.getByRole('link').getAttribute('href')).toBe('/documents/doc-1');
});

it('never says that nothing was saved when the answer was lost', async () => {
  answers.rpc = { data: null, error: new TypeError('Failed to fetch') };
  expect(await send()).toContain('rien ne sera compté deux fois');
  expect(screen.queryByRole('link')).toBeNull();
});
