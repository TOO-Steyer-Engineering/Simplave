-- ============================================================
-- Phase 5 / Step 2.4.1
-- Seed: DEV Project + DEV employee membership (idempotent)
-- Creates:
--   project: DEV-P1 (active)
--   membership: employee DEV-001 as 'worker'
-- ============================================================

do $$
declare
  v_tenant_id uuid;
  v_project_id uuid;
  v_employee_id uuid;
begin
  -- tenant
  select id into v_tenant_id
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  -- employee (DEV-001)
  select id into v_employee_id
  from public.hr_core_employees
  where tenant_id = v_tenant_id
    and employee_number = 'DEV-001'
  limit 1;

  if v_employee_id is null then
    raise exception 'Employee DEV-001 not found in public.hr_core_employees (tenant=%).', v_tenant_id;
  end if;

  -- project (DEV-P1)
  select id into v_project_id
  from public.projects
  where tenant_id = v_tenant_id
    and code = 'DEV-P1'
  limit 1;

  if v_project_id is null then
    insert into public.projects (tenant_id, code, name, is_active)
    values (v_tenant_id, 'DEV-P1', 'DEV Projekt 1', true)
    returning id into v_project_id;
  end if;

  -- membership (worker)
  insert into public.project_members (tenant_id, project_id, employee_id, member_role)
  select v_tenant_id, v_project_id, v_employee_id, 'worker'
  where not exists (
    select 1
    from public.project_members pm
    where pm.tenant_id = v_tenant_id
      and pm.project_id = v_project_id
      and pm.employee_id = v_employee_id
  );
end $$;
