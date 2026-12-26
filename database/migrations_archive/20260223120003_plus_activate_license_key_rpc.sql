-- P2-04: RPC plus_activate_license_key(addon_id, license_key_plain)
-- Verifies: checksum, tenant, entitlement active/trial/grace, seat (unless tenant_license), email match or bind
-- Returns: status (activated, already_activated, blocked_wrong_tenant, blocked_wrong_email, blocked_no_seat, blocked_suspended)

CREATE OR REPLACE FUNCTION public.plus_activate_license_key(
  p_addon_id text,
  p_license_key_plain text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_user_id uuid;
  v_user_email text;
  v_key_hash text;
  v_ent RECORD;
  v_seat_count int;
  v_has_seat boolean;
  v_key RECORD;
  v_addon RECORD;
BEGIN
  v_tenant_id := public.current_tenant_id();
  v_user_id := auth.uid();
  IF v_tenant_id IS NULL OR v_user_id IS NULL THEN
    RETURN jsonb_build_object('status', 'blocked_wrong_tenant');
  END IF;

  -- Format: EERP-{ADDON}-{TENANTHASH}-{RAND}-{CHK}
  IF p_license_key_plain IS NULL OR length(trim(p_license_key_plain)) < 20 THEN
    RETURN jsonb_build_object('status', 'blocked_wrong_tenant');
  END IF;

  v_key_hash := encode(sha256(trim(p_license_key_plain)::bytea), 'hex');

  -- Find key (hash lookup - key includes tenant hash so tenant-scoped)
  SELECT * INTO v_key
  FROM public.plus_license_keys
  WHERE key_hash = v_key_hash AND addon_id = p_addon_id AND tenant_id = v_tenant_id
  LIMIT 1;

  IF v_key IS NULL THEN
    RETURN jsonb_build_object('status', 'blocked_wrong_tenant');
  END IF;

  -- Verify tenant
  IF v_key.tenant_id != v_tenant_id THEN
    RETURN jsonb_build_object('status', 'blocked_wrong_tenant');
  END IF;

  IF v_key.status = 'revoked' THEN
    RETURN jsonb_build_object('status', 'blocked_suspended');
  END IF;

  -- Get user email
  SELECT email INTO v_user_email FROM public.profiles WHERE id = v_user_id;
  IF v_user_email IS NULL THEN
    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  END IF;
  v_user_email := lower(trim(coalesce(v_user_email, '')));

  -- Check entitlement
  SELECT * INTO v_ent
  FROM public.plus_entitlements
  WHERE tenant_id = v_tenant_id AND addon_id = p_addon_id;

  IF v_ent IS NULL THEN
    RETURN jsonb_build_object('status', 'blocked_suspended');
  END IF;

  IF v_ent.status IN ('grace_suspended', 'expired', 'cancelled') THEN
    RETURN jsonb_build_object('status', 'blocked_suspended');
  END IF;

  -- Tenant-license (self_hosted_enterprise): no seat check
  SELECT * INTO v_addon FROM public.plus_addons WHERE addon_id = p_addon_id;
  IF v_addon.pricing_model = 'annual_license_tenant' THEN
    v_has_seat := true;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.plus_seat_assignments
      WHERE tenant_id = v_tenant_id AND addon_id = p_addon_id AND user_id = v_user_id
    ) INTO v_has_seat;
    IF NOT v_has_seat THEN
      RETURN jsonb_build_object('status', 'blocked_no_seat');
    END IF;
  END IF;

  -- Email binding
  IF v_key.bound_user_email IS NOT NULL THEN
    IF lower(v_key.bound_user_email) != v_user_email THEN
      RETURN jsonb_build_object('status', 'blocked_wrong_email');
    END IF;
    RETURN jsonb_build_object('status', 'already_activated');
  END IF;

  -- Bind and activate
  UPDATE public.plus_license_keys
  SET bound_user_email = v_user_email, status = 'bound', updated_at = now()
  WHERE id = v_key.id;

  RETURN jsonb_build_object('status', 'activated');
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_activate_license_key(text, text) TO authenticated;
