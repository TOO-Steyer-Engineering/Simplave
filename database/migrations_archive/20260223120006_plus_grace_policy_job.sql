-- P2-08: Grace policy - retry day 3, suspend day 7
-- Scheduled job logic: run daily, transition grace_retry -> grace_suspended when grace_suspend_at passed

CREATE OR REPLACE FUNCTION public.plus_grace_policy_process()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE public.plus_entitlements
  SET status = 'grace_suspended',
      updated_at = now()
  WHERE status = 'grace_retry'
    AND grace_suspend_at IS NOT NULL
    AND grace_suspend_at <= now();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_grace_policy_process() TO authenticated;

-- Note: Call this from pg_cron or external scheduler:
-- SELECT public.plus_grace_policy_process();
