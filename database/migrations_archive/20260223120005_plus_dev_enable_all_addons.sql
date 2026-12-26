-- P2: Dev-only RPC to grant trial entitlements for all addons (14 days)
-- Only in development/preview; must not be exposed in production

CREATE OR REPLACE FUNCTION public.plus_dev_enable_all_addons()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_addon RECORD;
  v_count int := 0;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No tenant context');
  END IF;
  IF NOT public.has_plus_admin() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Plus admin required');
  END IF;

  FOR v_addon IN SELECT addon_id, pricing_model FROM public.plus_addons
  LOOP
    INSERT INTO public.plus_entitlements (
      tenant_id, addon_id, status, seat_count,
      trial_ends_at, valid_from
    )
    VALUES (
      v_tenant_id, v_addon.addon_id, 'trial',
      CASE WHEN v_addon.pricing_model = 'annual_license_tenant' THEN 1 ELSE 5 END,
      now() + interval '14 days',
      now()
    )
    ON CONFLICT (tenant_id, addon_id) DO UPDATE SET
      status = 'trial',
      trial_ends_at = now() + interval '14 days',
      updated_at = now();
    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'count', v_count);
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_dev_enable_all_addons() TO authenticated;
