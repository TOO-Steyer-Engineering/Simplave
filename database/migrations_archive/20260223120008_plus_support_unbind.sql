-- P2-10: Support unbind - only support_agent_internal can unbind license
-- Unbind: set bound_user_email = NULL, status = 'available'

CREATE OR REPLACE FUNCTION public.has_support_role()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = public.current_tenant_id()
      AND r.tenant_id = public.current_tenant_id()
      AND r.name = 'support_agent_internal'
  );
$$;
GRANT EXECUTE ON FUNCTION public.has_support_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.plus_support_unbind_license(p_license_key_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_support_role() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Support role required');
  END IF;

  UPDATE public.plus_license_keys
  SET bound_user_email = NULL, status = 'available', updated_at = now()
  WHERE id = p_license_key_id AND status = 'bound';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'License not found or not bound');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.plus_support_unbind_license(uuid) TO authenticated;
