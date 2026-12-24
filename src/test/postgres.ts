import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';

// A throwaway Postgres inside the test, with the real migration files and two shops.
// Nothing here connects to Supabase.

export const USERS = {
  shop: '10000000-0000-0000-0000-000000000001',
  otherShop: '20000000-0000-0000-0000-000000000002',
  stranger: '30000000-0000-0000-0000-000000000003',
};

const migration = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, 'utf8');

/** The parts of a Supabase project the migrations rely on. */
const SUPABASE = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  CREATE TABLE auth.users (
    instance_id UUID, id UUID PRIMARY KEY, aud TEXT, role TEXT, email TEXT UNIQUE, encrypted_password TEXT,
    email_confirmed_at TIMESTAMPTZ, recovery_sent_at TIMESTAMPTZ, last_sign_in_at TIMESTAMPTZ, raw_app_meta_data JSONB,
    raw_user_meta_data JSONB, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ, confirmation_token TEXT, email_change TEXT,
    email_change_token_new TEXT, recovery_token TEXT);
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE
    AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', TRUE), '')::UUID $$;
`;

export async function createDatabase() {
  const db = await PGlite.create({ extensions: { pgcrypto, uuid_ossp } });
  await db.exec(SUPABASE);
  for (const name of ['0002_crm_dedicated_schema', '0004_isolate_crm', '0005_shop', '0006_design_crm']) {
    await db.exec(migration(name));
  }
  await db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${USERS.shop}', 'a@example.com'), ('${USERS.otherShop}', 'b@example.com'),
      ('${USERS.stranger}', 'c@example.com');
    INSERT INTO crm.orgs (name) VALUES ('Autre');
    UPDATE crm.orgs SET tax_rate = 18;
    INSERT INTO crm.members (user_id, org_id) SELECT '${USERS.shop}', id FROM crm.orgs WHERE name = 'TECAA';
    INSERT INTO crm.members (user_id, org_id) SELECT '${USERS.otherShop}', id FROM crm.orgs WHERE name = 'Autre';
  `);

  /** Runs one statement the way the API does: as a signed-in user, with row security on. */
  const as = async <T = any>(user: string, sql: string, values: unknown[] = []): Promise<T[]> =>
    db.transaction(async (tx) => {
      await tx.query(`SELECT set_config('request.jwt.claim.sub', $1, TRUE)`, [user]);
      await tx.exec('SET LOCAL ROLE authenticated');
      return (await tx.query<T>(sql, values)).rows;
    });

  /** Calls a function by name, like supabase.rpc(). */
  const rpc = async (user: string, name: string, args: Record<string, unknown>): Promise<any> => {
    const entries = Object.entries(args).filter(([, value]) => value !== undefined);
    const list = entries.map(([key], i) => `${key} => $${i + 1}`).join(', ');
    const [row] = await as<{ result: unknown }>(
      user,
      `SELECT crm.${name}(${list}) AS result`,
      entries.map(([, value]) => value),
    );
    return row.result;
  };
  return { db, as, rpc };
}
