-- P7-03: Supporting indexes for projects / project_members / employees

CREATE INDEX IF NOT EXISTS idx_hr_core_employees_tenant_user
  ON public.hr_core_employees(tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_project_members_tenant_project_role
  ON public.project_members(tenant_id, project_id, member_role);

CREATE INDEX IF NOT EXISTS idx_project_members_tenant_employee
  ON public.project_members(tenant_id, employee_id);
