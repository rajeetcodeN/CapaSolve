-- 0003: Row-level security as defence in depth.
--
-- What this does
--   * Enables RLS on every tenant table and revokes default PUBLIC access.
--   * Adds tenant-isolation policies keyed on the per-transaction setting `app.org_id`.
--   * Pins search_path on SECURITY DEFINER functions (prevents search_path hijacking).
--
-- What this does NOT change
--   The application connects as the table OWNER, and owners bypass RLS (no FORCE). App
--   behaviour is therefore unchanged; tenant isolation for the app is enforced in the server
--   layer (src/lib/session.server.ts -> requireOrgContext). Any OTHER role — a Neon Data API
--   role, read-only analyst role, or leaked non-owner credential — now sees only rows for the
--   org in `app.org_id`, and nothing if it is unset.
--
-- Next step (tracked in docs/PRODUCTION_READINESS_NOV_2026.md): run the app as a dedicated
-- non-owner role and `SET LOCAL app.org_id` per request, so RLS also covers app queries.
--
-- Rollback:
--   For each table below: ALTER TABLE public.<t> DISABLE ROW LEVEL SECURITY;
--                         DROP POLICY IF EXISTS tenant_isolation ON public.<t>;
--   (Function search_path pins are harmless and can stay.)

CREATE OR REPLACE FUNCTION public.current_app_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT NULLIF(current_setting('app.org_id', true), '')::uuid;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations', 'organization_members', 'invitations', 'profiles', 'schedules',
    'schedule_data', 'audit_logs', 'machine_groups', 'machines', 'capacity_profiles',
    'daily_capacity_overrides', 'scheduler_configs', 'schedule_execution_logs', 'api_keys',
    'subscriptions', 'rate_limits'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
      EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I', t);
    END IF;
  END LOOP;

  -- Tables with a direct org_id column
  FOREACH t IN ARRAY ARRAY[
    'organization_members', 'invitations', 'schedules', 'audit_logs', 'machine_groups',
    'machines', 'capacity_profiles', 'schedule_execution_logs', 'api_keys', 'subscriptions'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format(
        'CREATE POLICY tenant_isolation ON public.%I USING (org_id = public.current_app_org_id()) WITH CHECK (org_id = public.current_app_org_id())',
        t
      );
    END IF;
  END LOOP;
END $$;

CREATE POLICY tenant_isolation ON public.organizations
  USING (id = public.current_app_org_id())
  WITH CHECK (id = public.current_app_org_id());

CREATE POLICY tenant_isolation ON public.profiles
  USING (EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.user_id = profiles.id AND m.org_id = public.current_app_org_id()
  ));

CREATE POLICY tenant_isolation ON public.schedule_data
  USING (EXISTS (
    SELECT 1 FROM public.schedules s
    WHERE s.id = schedule_data.schedule_id AND s.org_id = public.current_app_org_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.schedules s
    WHERE s.id = schedule_data.schedule_id AND s.org_id = public.current_app_org_id()
  ));

CREATE POLICY tenant_isolation ON public.scheduler_configs
  USING (EXISTS (
    SELECT 1 FROM public.schedules s
    WHERE s.id = scheduler_configs.schedule_id AND s.org_id = public.current_app_org_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.schedules s
    WHERE s.id = scheduler_configs.schedule_id AND s.org_id = public.current_app_org_id()
  ));

CREATE POLICY tenant_isolation ON public.daily_capacity_overrides
  USING (EXISTS (
    SELECT 1 FROM public.capacity_profiles p
    WHERE p.id = daily_capacity_overrides.profile_id AND p.org_id = public.current_app_org_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.capacity_profiles p
    WHERE p.id = daily_capacity_overrides.profile_id AND p.org_id = public.current_app_org_id()
  ));

-- rate_limits: no policy => non-owner roles have no access at all.

-- Pin search_path on SECURITY DEFINER helpers created by the baseline script.
DO $$
BEGIN
  IF to_regprocedure('public.get_user_role_in_org(uuid, uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.get_user_role_in_org(uuid, uuid) SET search_path = public;
  END IF;
  IF to_regprocedure('public.is_org_member(uuid, uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.is_org_member(uuid, uuid) SET search_path = public;
  END IF;
  IF to_regprocedure('public.handle_new_user_signup()') IS NOT NULL THEN
    ALTER FUNCTION public.handle_new_user_signup() SET search_path = public, auth;
  END IF;
  IF to_regprocedure('public.sync_neon_auth_user_to_auth_users()') IS NOT NULL THEN
    ALTER FUNCTION public.sync_neon_auth_user_to_auth_users() SET search_path = public, auth;
  END IF;
END $$;
