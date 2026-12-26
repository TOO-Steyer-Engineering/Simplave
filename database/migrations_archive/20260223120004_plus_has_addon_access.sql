-- P2-05: Helper has_addon_access(addon_id) for entitlement gating
-- Returns true if: entitlement active/trial/grace_retry AND (tenant_license OR user has seat)

CREATE OR REPLACE FUNCTION public.has_addon_access(p_addon_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_ent RECORD;
  v_addon RECORD;
  v_has_seat boolean;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT * INTO v_ent
  FROM public.plus_entitlements
  WHERE tenant_id = v_tenant_id AND addon_id = p_addon_id;

  IF v_ent IS NULL THEN
    RETURN false;
  END IF;

  IF v_ent.status NOT IN ('active', 'trial', 'grace_retry') THEN
    RETURN false;
  END IF;

  SELECT * INTO v_addon FROM public.plus_addons WHERE addon_id = p_addon_id;
  IF v_addon.pricing_model = 'annual_license_tenant' THEN
    RETURN true;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.plus_seat_assignments
    WHERE tenant_id = v_tenant_id AND addon_id = p_addon_id AND user_id = auth.uid()
  ) INTO v_has_seat;

  RETURN v_has_seat;
END;
$$;

GRANT EXECUTE ON FUNCTION public.has_addon_access(text) TO authenticated;
