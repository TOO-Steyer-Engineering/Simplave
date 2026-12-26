-- A12a — Outbox claiming, retry metadata, digest send dedupe, job heartbeat helpers.
-- Service-role workers call SECURITY DEFINER RPCs; no new authenticated RLS surfaces.

ALTER TABLE public.finance_steering_external_delivery_outbox
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS processing_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_terminal_failure boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.finance_steering_external_delivery_outbox.next_retry_at IS
  'A12a: when a retryable failed row may be claimed again.';
COMMENT ON COLUMN public.finance_steering_external_delivery_outbox.processing_started_at IS
  'A12a: claim timestamp for processing rows (stuck recovery).';
COMMENT ON COLUMN public.finance_steering_external_delivery_outbox.is_terminal_failure IS
  'A12a: when true, failed rows are not auto-retried (e.g. missing profile email).';

CREATE INDEX IF NOT EXISTS idx_fin_steering_ext_outbox_retry
  ON public.finance_steering_external_delivery_outbox (status, next_retry_at, created_at)
  WHERE status = 'failed' AND is_terminal_failure = false;

CREATE INDEX IF NOT EXISTS idx_fin_steering_ext_outbox_processing_started
  ON public.finance_steering_external_delivery_outbox (processing_started_at)
  WHERE status = 'processing';

UPDATE public.finance_steering_external_delivery_outbox
SET processing_started_at = COALESCE(processing_started_at, created_at)
WHERE status = 'processing' AND processing_started_at IS NULL;

UPDATE public.finance_steering_external_delivery_outbox
SET is_terminal_failure = true
WHERE status = 'failed' AND last_error = 'missing_profile_email';

ALTER TABLE public.finance_steering_external_digest_ledger
  ADD COLUMN IF NOT EXISTS claim_expires_at timestamptz;

COMMENT ON COLUMN public.finance_steering_external_digest_ledger.claim_expires_at IS
  'A12a: short-lived worker claim; expired claims are released for retry.';

CREATE TABLE IF NOT EXISTS public.finance_steering_external_digest_send_log (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, period_key)
);

ALTER TABLE public.finance_steering_external_digest_send_log ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.finance_steering_external_digest_send_log IS
  'A12a: idempotency record — one successful digest send per tenant/user/period_key.';

CREATE TABLE IF NOT EXISTS public.finance_steering_a12a_job_heartbeat (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_kind text NOT NULL CHECK (job_kind IN ('outbox', 'digest', 'recover')),
  run_at timestamptz NOT NULL DEFAULT now(),
  stats jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.finance_steering_a12a_job_heartbeat ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.finance_steering_a12a_job_heartbeat IS
  'A12a: last-run stats for cron/worker diagnostics (service role only).';

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_recover_outbox_processing(
  p_stale_after interval DEFAULT interval '15 minutes'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH updated AS (
    UPDATE public.finance_steering_external_delivery_outbox
    SET
      status = 'pending',
      processing_started_at = NULL,
      next_retry_at = now(),
      last_error = COALESCE(last_error, 'processing_timeout_recovered')
    WHERE status = 'processing'
      AND processing_started_at IS NOT NULL
      AND processing_started_at < (now() - p_stale_after)
    RETURNING 1
  )
  SELECT count(*)::integer INTO n FROM updated;
  RETURN COALESCE(n, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_claim_outbox_batch(p_limit integer)
RETURNS SETOF public.finance_steering_external_delivery_outbox
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH cte AS (
    SELECT id
    FROM public.finance_steering_external_delivery_outbox
    WHERE (
      status = 'pending'
      OR (
        status = 'failed'
        AND is_terminal_failure = false
        AND attempt_count < 8
        AND (next_retry_at IS NULL OR next_retry_at <= now())
      )
    )
    ORDER BY created_at ASC
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.finance_steering_external_delivery_outbox AS o
  SET
    status = 'processing',
    processing_started_at = now()
  FROM cte
  WHERE o.id = cte.id
  RETURNING o.*;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_recover_digest_claims()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH updated AS (
    UPDATE public.finance_steering_external_digest_ledger
    SET claim_expires_at = NULL
    WHERE claim_expires_at IS NOT NULL
      AND claim_expires_at < now()
    RETURNING 1
  )
  SELECT count(*)::integer INTO n FROM updated;
  RETURN COALESCE(n, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_claim_digest_ledger_batch(
  p_limit integer,
  p_tenant_id uuid DEFAULT NULL
)
RETURNS SETOF public.finance_steering_external_digest_ledger
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH cte AS (
    SELECT l.tenant_id, l.user_id, l.period_key
    FROM public.finance_steering_external_digest_ledger AS l
    WHERE jsonb_array_length(l.items) > 0
      AND (p_tenant_id IS NULL OR l.tenant_id = p_tenant_id)
      AND NOT EXISTS (
        SELECT 1
        FROM public.finance_steering_external_digest_send_log AS s
        WHERE s.tenant_id = l.tenant_id
          AND s.user_id = l.user_id
          AND s.period_key = l.period_key
      )
      AND (l.claim_expires_at IS NULL OR l.claim_expires_at < now())
    ORDER BY l.updated_at ASC
    LIMIT p_limit
    FOR UPDATE OF l SKIP LOCKED
  )
  UPDATE public.finance_steering_external_digest_ledger AS d
  SET claim_expires_at = now() + interval '10 minutes'
  FROM cte
  WHERE d.tenant_id = cte.tenant_id
    AND d.user_id = cte.user_id
    AND d.period_key = cte.period_key
  RETURNING d.*;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_release_digest_claim(
  p_tenant_id uuid,
  p_user_id uuid,
  p_period_key text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.finance_steering_external_digest_ledger
  SET claim_expires_at = NULL
  WHERE tenant_id = p_tenant_id
    AND user_id = p_user_id
    AND period_key = p_period_key;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_finalize_digest_send(
  p_tenant_id uuid,
  p_user_id uuid,
  p_period_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    INSERT INTO public.finance_steering_external_digest_send_log (tenant_id, user_id, period_key)
    VALUES (p_tenant_id, p_user_id, p_period_key);
  EXCEPTION
    WHEN unique_violation THEN
      NULL;
  END;

  DELETE FROM public.finance_steering_external_digest_ledger
  WHERE tenant_id = p_tenant_id
    AND user_id = p_user_id
    AND period_key = p_period_key;
END;
$$;

CREATE OR REPLACE FUNCTION public.finance_steering_a12a_digest_backlog_count(p_tenant_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT count(*)::integer
  FROM public.finance_steering_external_digest_ledger
  WHERE tenant_id = p_tenant_id
    AND jsonb_array_length(items) > 0;
$$;

GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_recover_outbox_processing(interval) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_claim_outbox_batch(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_recover_digest_claims() TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_claim_digest_ledger_batch(integer, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_release_digest_claim(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_finalize_digest_send(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.finance_steering_a12a_digest_backlog_count(uuid) TO service_role;
