-- HR+ add-on removed: former HR+ features are part of core HR for all tenants.
-- Role-based access remains via hr_core_can_manage() and app-layer permission checks.

CREATE OR REPLACE FUNCTION public.has_hr_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.current_tenant_id() IS NOT NULL;
$$;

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

  -- HR+ is bundled with core HR (no separate marketplace add-on).
  IF p_addon_id = 'hr_plus' THEN
    RETURN true;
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
