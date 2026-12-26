-- P4-03, P4-04: Extend has_permission for public.permissions, update has_plus_admin (permission-based, remove owner), harden support unbind
-- Spec: p4_rbac_role_normalization_plus_admin_support_roles_ops_hardening

-- Extend has_permission to also check public.role_permissions (for plus.manage, support.internal, etc.)
CREATE OR REPLACE FUNCTION public.has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    -- Check public.permissions + public.role_permissions
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions p ON p.id = rp.permission_id AND p.key = p_key
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = public.current_tenant_id()
      AND r.tenant_id = public.current_tenant_id()
    UNION
    -- Check templates_plus.role_permission_assignments (templates.manage, templates.use)
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN templates_plus.role_permission_assignments rpa
      ON rpa.tenant_id = r.tenant_id AND rpa.role_name = r.name AND rpa.permission_key = p_key
    WHERE ur.user_id = auth.uid()
      AND r.tenant_id = public.current_tenant_id()
      AND rpa.is_active = true
  );
$$;

-- has_plus_admin: permission-based (plus.manage) with role fallback; owner REMOVED per spec
CREATE OR REPLACE FUNCTION public.has_plus_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.has_permission('plus.manage')
  OR EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = public.current_tenant_id()
      AND r.tenant_id = public.current_tenant_id()
      AND r.name IN ('admin', 'gf', 'it_admin')
  );
$$;

-- plus_support_unbind_license: require support.internal permission OR support_agent_internal role (backward compat)
CREATE OR REPLACE FUNCTION public.plus_support_unbind_license(p_license_key_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission('support.internal') AND NOT public.has_support_role() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Support permission or role required');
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
