-- Security hardening: DB-backed rate limiting (idempotent — safe to re-run)

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rate_limits_window_idx
  ON public.rate_limits (window_start);

-- Helpful for cleaning out stale buckets.
CREATE OR REPLACE FUNCTION public.prune_rate_limits() RETURNS void AS $$
BEGIN
  DELETE FROM public.rate_limits WHERE window_start < now() - interval '1 day';
END;
$$ LANGUAGE plpgsql;