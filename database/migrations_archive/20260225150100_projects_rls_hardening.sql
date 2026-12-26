-- P7-02: Projects + project_members RLS hardening – permissions and project roles
-- projects_modify_admin: ALL when has_permission('projects.manage') OR has_tenant_role(['admin','office'])
-- projects_update_leads: UPDATE when can_manage_project(id); INSERT/DELETE restricted to admin policy
-- project_members_write: ALL when has_permission OR has_tenant_role

-- projects
DROP POLICY IF EXISTS projects_select ON public.projects;
DROP POLICY IF EXISTS projects_modify ON public.projects;
DROP POLICY IF EXISTS projects_modify_admin ON public.projects;
DROP POLICY IF EXISTS projects_update_leads ON public.projects;

CREATE POLICY projects_select ON public.projects
  FOR SELECT
  TO authenticated
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY projects_modify_admin ON public.projects
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','office'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','office'])
    )
  );

CREATE POLICY projects_update_leads ON public.projects
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_manage_project(id)
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.can_manage_project(id)
  );

-- project_members
DROP POLICY IF EXISTS project_members_select ON public.project_members;
DROP POLICY IF EXISTS project_members_write ON public.project_members;
DROP POLICY IF EXISTS project_members_modify ON public.project_members;

CREATE POLICY project_members_select ON public.project_members
  FOR SELECT
  TO authenticated
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY project_members_write ON public.project_members
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','office'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','office'])
    )
  );
