-- Projects MVP: can_manage_project includes member_role Admin/Office for members management
CREATE OR REPLACE FUNCTION public.can_manage_project(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('projects.manage')
    OR public.has_tenant_role(array['admin','office'])
    OR EXISTS (
      SELECT 1
      FROM public.project_members pm
      WHERE pm.tenant_id = public.current_tenant_id()
        AND pm.project_id = p_project_id
        AND pm.employee_id = public.current_employee_id()
        AND pm.member_role IN ('project_lead','site_manager','pl','bl','tpl','Admin','Office')
    );
$$;

GRANT EXECUTE ON FUNCTION public.can_manage_project(uuid) TO authenticated;
