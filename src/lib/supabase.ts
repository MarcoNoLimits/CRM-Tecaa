import { createClient } from '@supabase/supabase-js';
import { demoClient } from './demo/client';
import { isDemo } from './demo/mode';

function createCrmClient() {
  const url = import.meta.env.VITE_SUPABASE_URL as string;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  if (!url || !key) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables');
  }
  // The Supabase project is shared with other apps. The CRM only ever uses its own
  // 'crm' schema and keeps its own session key. Each hook casts to src/types/schema.ts.
  return createClient(url, key, { db: { schema: 'crm' }, auth: { storageKey: 'crm-tecaa-auth' } });
}

type CrmClient = ReturnType<typeof createCrmClient>;

export const supabase: CrmClient = isDemo ? (demoClient as unknown as CrmClient) : createCrmClient();
