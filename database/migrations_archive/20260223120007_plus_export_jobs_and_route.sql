-- P2-09: plus_export_jobs already in plus_core migration
-- This migration adds RPC for requesting downgrade export

CREATE OR REPLACE FUNCTION public.plus_request_export_job(p_addon_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_user_id uuid;
  v_job_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  v_user_id := auth.uid();
  IF v_tenant_id IS NULL OR v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.has_plus_admin() THEN
    RAISE EXCEPTION 'Plus admin required';
  END IF;

  INSERT INTO public.plus_export_jobs (
    tenant_id, addon_id, requested_by_user_id, status
  )
  VALUES (v_tenant_id, p_addon_id, v_user_id, 'pending')
  RETURNING id INTO v_job_id;

  RETURN v_job_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_request_export_job(text) TO authenticated;
