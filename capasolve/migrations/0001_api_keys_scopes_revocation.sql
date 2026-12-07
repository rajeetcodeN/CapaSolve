-- 0001: API keys gain scopes and soft revocation (used by /api/v1 and Settings -> API Keys).
--
-- Rollback:
--   ALTER TABLE public.api_keys DROP COLUMN IF EXISTS scopes;
--   ALTER TABLE public.api_keys DROP COLUMN IF EXISTS revoked_at;
--   DROP INDEX IF EXISTS idx_api_keys_org;

ALTER TABLE public.api_keys
  ADD COLUMN IF NOT EXISTS scopes TEXT[] NOT NULL DEFAULT ARRAY['read', 'write', 'solve'],
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_api_keys_org ON public.api_keys (org_id);
