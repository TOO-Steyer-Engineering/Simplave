-- RBAC: user_permission_overrides in has_permission + Admin-RPCs

-- Unique constraint for upserts
ALTER TABLE public.user_permission_overrides
  DROP CONSTRAINT IF EXISTS user_permission_overrides_user_permission_unique;

ALTER TABLE public.user_permission_overrides
  ADD CONSTRAINT user_permission_overrides_user_permission_unique
  UNIQUE (tenant_id, user_id, permission_id);

-- Deny overrides win, then grant overrides, then role-based permissions
CREATE OR REPLACE FUNCTION public.has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.user_permission_overrides upo
      JOIN public.permissions p ON p.id = upo.permission_id AND p.key = p_key
      WHERE upo.user_id = auth.uid()
        AND upo.tenant_id = public.current_tenant_id()
        AND upo.is_granted = false
        AND (upo.valid_until IS NULL OR upo.valid_until > now())
    ) THEN false
    WHEN EXISTS (
      SELECT 1
      FROM public.user_permission_overrides upo
      JOIN public.permissions p ON p.id = upo.permission_id AND p.key = p_key
      WHERE upo.user_id = auth.uid()
        AND upo.tenant_id = public.current_tenant_id()
        AND upo.is_granted = true
        AND (upo.valid_until IS NULL OR upo.valid_until > now())
    ) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions p ON p.id = rp.permission_id AND p.key = p_key
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = public.current_tenant_id()
        AND r.tenant_id = public.current_tenant_id()
      UNION
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN templates_plus.role_permission_assignments rpa
        ON rpa.tenant_id = r.tenant_id
       AND rpa.role_name = r.name
       AND rpa.permission_key = p_key
      WHERE ur.user_id = auth.uid()
        AND r.tenant_id = public.current_tenant_id()
        AND rpa.is_active = true
    )
  END;
$$;

-- True when any permission in module has an active deny override for current user
CREATE OR REPLACE FUNCTION public.has_module_permission_deny(p_module text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_permission_overrides upo
    JOIN public.permissions p ON p.id = upo.permission_id
    WHERE upo.user_id = auth.uid()
      AND upo.tenant_id = public.current_tenant_id()
      AND upo.is_granted = false
      AND (upo.valid_until IS NULL OR upo.valid_until > now())
      AND (
        p.key = p_module
        OR p.key LIKE p_module || '.%'
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_module_permission_deny(text) TO authenticated;

-- Effective access for a user (admin UI); caller must have roles.manage
CREATE OR REPLACE FUNCTION public.get_user_access(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_result jsonb := '[]'::jsonb;
  v_perm record;
  v_granted boolean;
  v_source text;
BEGIN
  IF NOT public.has_permission('roles.manage') THEN
    RAISE EXCEPTION 'roles.manage required';
  END IF;

  v_tenant := public.current_tenant_id();
  IF v_tenant IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  FOR v_perm IN
    SELECT p.id, p.key
    FROM public.permissions p
    WHERE p.key ~ '^(crm|projects|finance|inventory|hr|mail|settings|roles|users|audit|documents|ai|plus|templates)\.'
       OR p.key IN (
         'crm.read','crm.write','crm.manage',
         'projects.read','projects.write','projects.manage',
         'finance.read','finance.write','finance.manage',
         'inventory.read','inventory.write','inventory.manage',
         'hr.read','hr.write','hr.manage',
         'mail.read','mail.write','mail.manage'
       )
    ORDER BY p.key
  LOOP
    v_source := 'none';
    v_granted := false;

    IF EXISTS (
      SELECT 1
      FROM public.user_permission_overrides upo
      WHERE upo.user_id = p_user_id
        AND upo.tenant_id = v_tenant
        AND upo.permission_id = v_perm.id
        AND upo.is_granted = false
        AND (upo.valid_until IS NULL OR upo.valid_until > now())
    ) THEN
      v_granted := false;
      v_source := 'override_deny';
    ELSIF EXISTS (
      SELECT 1
      FROM public.user_permission_overrides upo
      WHERE upo.user_id = p_user_id
        AND upo.tenant_id = v_tenant
        AND upo.permission_id = v_perm.id
        AND upo.is_granted = true
        AND (upo.valid_until IS NULL OR upo.valid_until > now())
    ) THEN
      v_granted := true;
      v_source := 'override_grant';
    ELSIF EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.role_permissions rp ON rp.role_id = r.id
      WHERE ur.user_id = p_user_id
        AND ur.tenant_id = v_tenant
        AND r.tenant_id = v_tenant
        AND rp.permission_id = v_perm.id
    ) THEN
      v_granted := true;
      v_source := 'role';
    END IF;

    v_result := v_result || jsonb_build_array(
      jsonb_build_object(
        'permission_key', v_perm.key,
        'permission_id', v_perm.id,
        'granted', v_granted,
        'source', v_source
      )
    );
  END LOOP;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_access(uuid) TO authenticated;

-- RLS: only roles.manage can write overrides
DROP POLICY IF EXISTS "user_permission_overrides: insert manage" ON public.user_permission_overrides;
DROP POLICY IF EXISTS "user_permission_overrides: update manage" ON public.user_permission_overrides;
DROP POLICY IF EXISTS "user_permission_overrides: delete manage" ON public.user_permission_overrides;

CREATE POLICY "user_permission_overrides: insert manage"
  ON public.user_permission_overrides FOR INSERT
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles.manage')
  );

CREATE POLICY "user_permission_overrides: update manage"
  ON public.user_permission_overrides FOR UPDATE
  USING (tenant_id = public.current_tenant_id() AND public.has_permission('roles.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('roles.manage'));

CREATE POLICY "user_permission_overrides: delete manage"
  ON public.user_permission_overrides FOR DELETE
  USING (tenant_id = public.current_tenant_id() AND public.has_permission('roles.manage'));
