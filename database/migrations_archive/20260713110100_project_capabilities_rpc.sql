-- Project-level capabilities from membership role + global projects permissions

CREATE OR REPLACE FUNCTION public.project_capabilities(p_project_id uuid)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caps text[] := ARRAY[]::text[];
  v_role text;
BEGIN
  IF public.has_permission('projects.manage') THEN
    RETURN ARRAY[
      'view_project',
      'sitelog.read',
      'sitelog.write',
      'plan.manage',
      'config.manage'
    ];
  END IF;

  IF public.has_permission('projects.write') OR public.has_permission('projects.sitelog.write') THEN
    v_caps := v_caps || ARRAY['view_project', 'sitelog.read', 'sitelog.write'];
  ELSIF public.has_permission('projects.read') OR public.has_permission('projects.sitelog.read') THEN
    v_caps := v_caps || ARRAY['view_project', 'sitelog.read'];
  END IF;

  SELECT pm.member_role INTO v_role
  FROM public.project_members pm
  WHERE pm.tenant_id = public.current_tenant_id()
    AND pm.project_id = p_project_id
    AND pm.employee_id = public.current_employee_id()
  LIMIT 1;

  IF v_role IS NOT NULL THEN
    IF v_role IN ('project_lead', 'site_manager', 'pl', 'bl', 'tpl', 'Admin', 'Office') THEN
      v_caps := v_caps || ARRAY['view_project', 'sitelog.read', 'sitelog.write'];
    END IF;
    IF v_role IN ('project_lead', 'pl', 'bl', 'tpl', 'Admin') THEN
      v_caps := v_caps || ARRAY['plan.manage', 'config.manage'];
    ELSIF v_role IN ('site_manager') THEN
      v_caps := v_caps || ARRAY['plan.manage'];
    ELSIF v_role IN ('worker', 'external') THEN
      v_caps := v_caps || ARRAY['view_project', 'sitelog.read'];
    END IF;
  END IF;

  SELECT ARRAY(SELECT DISTINCT unnest(v_caps)) INTO v_caps;
  RETURN COALESCE(v_caps, ARRAY[]::text[]);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_access_project_capability(p_project_id uuid, p_capability text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_capability = ANY(public.project_capabilities(p_project_id));
$$;

GRANT EXECUTE ON FUNCTION public.project_capabilities(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_project_capability(uuid, text) TO authenticated;
