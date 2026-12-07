-- 0004: One schedule per organization.
-- The app reads and writes a single plan per organization. Without this index two concurrent
-- first saves could create two schedules, and the app would only ever show one of them.
--
-- If this migration stops with "duplicate schedules", list them with:
--   SELECT s.org_id, s.id, s.created_at, sd.updated_at
--   FROM public.schedules s LEFT JOIN public.schedule_data sd ON sd.schedule_id = s.id
--   WHERE s.org_id IN (SELECT org_id FROM public.schedules GROUP BY org_id HAVING count(*) > 1)
--   ORDER BY s.org_id, s.created_at;
-- The app uses the oldest one per organization. Back up the others before deleting them.
--
-- Rollback:
--   DROP INDEX IF EXISTS public.schedules_org_id_unique;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.schedules GROUP BY org_id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'duplicate schedules exist for at least one organization; see 0004 header';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS schedules_org_id_unique ON public.schedules (org_id);
