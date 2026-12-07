-- 0002: Shared fixed-window rate-limit counters (src/lib/rate-limit.server.ts).
-- Old windows are pruned opportunistically by the application.
--
-- Rollback:
--   DROP TABLE IF EXISTS public.rate_limits;

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON public.rate_limits (window_start);
