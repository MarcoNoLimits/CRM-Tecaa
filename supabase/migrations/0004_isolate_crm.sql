-- =============================================================================
-- Isolate the CRM inside a Supabase project shared with other apps.
-- Only people listed in crm.members can see or change CRM data. An account in
-- another app on the same project gives no access here.
-- =============================================================================

-- 1. Stop every sign-up in the project from being copied into the CRM.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS crm.handle_new_user();

-- 2. The CRM's own access list. Managed from the SQL editor, never from the app.
CREATE TABLE IF NOT EXISTS crm.members (
  user_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'manager', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE crm.members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION crm.is_member(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM crm.members m WHERE m.user_id = uid) $$;

REVOKE ALL ON FUNCTION crm.is_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION crm.is_member(UUID) TO authenticated, service_role;

-- 3. Replace every existing policy in the crm schema.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'crm' LOOP
    EXECUTE format('DROP POLICY %I ON crm.%I', r.policyname, r.tablename);
  END LOOP;
  FOR r IN SELECT unnest(ARRAY['companies','contacts','pipeline_stages','deals','activities','tasks']) AS t LOOP
    EXECUTE format(
      'CREATE POLICY members_only ON crm.%I FOR ALL TO authenticated USING ((SELECT crm.is_member())) WITH CHECK ((SELECT crm.is_member()))',
      r.t);
  END LOOP;
END $$;

CREATE POLICY members_read ON crm.profiles FOR SELECT TO authenticated
  USING ((SELECT crm.is_member()) AND crm.is_member(id));
CREATE POLICY own_membership ON crm.members FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 4. Signed-out visitors get nothing; members get only what the app needs.
REVOKE ALL ON ALL TABLES IN SCHEMA crm FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA crm FROM anon;
REVOKE USAGE ON SCHEMA crm FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA crm REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA crm REVOKE ALL ON SEQUENCES FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON crm.companies, crm.contacts, crm.pipeline_stages, crm.deals, crm.activities, crm.tasks
  TO authenticated;
GRANT SELECT ON crm.profiles, crm.members TO authenticated;

NOTIFY pgrst, 'reload schema';
