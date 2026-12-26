-- P7-01: Projects permission helpers – has_permission (ensure), can_manage_project (no auth.users/email)
-- Uses employees.user_id / current_employee_id; no reference to auth.users or email.

-- Ensure has_permission exists (tenant-scoped, checks user_roles -> role_permissions -> permissions.key)
-- Already exists from 20260224172450; re-grant for safety.
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated;

-- Replace can_manage_project: remove email-based mapping; use current_employee_id + project_members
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
        AND pm.member_role IN ('project_lead','site_manager','pl','bl','tpl')
    );
$$;

GRANT EXECUTE ON FUNCTION public.can_manage_project(uuid) TO authenticated;
