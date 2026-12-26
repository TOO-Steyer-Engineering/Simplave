-- ============================================================
-- Minimal Seed for Calendar UI (idempotent)
-- - planning_types: vacation/sick/flex/project
-- - one employee: DEV-001 (active)
-- Works whether tables have tenant_id column or not
-- ============================================================

do $$
declare
  v_tenant_id uuid;
  v_pt_has_tenant boolean;
  v_emp_has_tenant boolean;
begin
  -- tenant (first)
  select id into v_tenant_id
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  -- planning_types has tenant_id?
  select exists (
    select 1
    from information_schema.columns
    where table_schema='public'
      and table_name='planning_types'
      and column_name='tenant_id'
  ) into v_pt_has_tenant;

  -- employees has tenant_id?
  select exists (
    select 1
    from information_schema.columns
    where table_schema='public'
      and table_name='employees'
      and column_name='tenant_id'
  ) into v_emp_has_tenant;

  -- planning_types seed
  if v_pt_has_tenant then
    insert into public.planning_types (tenant_id, code, label, is_project, is_active)
    select v_tenant_id, x.code, x.label, x.is_project, true
    from (values
      ('vacation','Urlaub',false),
      ('sick','Krank',false),
      ('flex','Gleitzeit',false),
      ('project','Projekt',true)
    ) as x(code,label,is_project)
    where not exists (
      select 1 from public.planning_types pt
      where pt.tenant_id = v_tenant_id and pt.code = x.code
    );
  else
    insert into public.planning_types (code, label, is_project, is_active)
    select x.code, x.label, x.is_project, true
    from (values
      ('vacation','Urlaub',false),
      ('sick','Krank',false),
      ('flex','Gleitzeit',false),
      ('project','Projekt',true)
    ) as x(code,label,is_project)
    where not exists (
      select 1 from public.planning_types pt
      where pt.code = x.code
    );
  end if;

  -- one employee seed
  if v_emp_has_tenant then
    insert into public.hr_core_employees (tenant_id, employee_number, code, first_name, last_name, is_active)
    select v_tenant_id, 'DEV-001', 'DEV-001', 'Erika', 'DevUser', true
    where not exists (
      select 1 from public.hr_core_employees e
      where e.tenant_id = v_tenant_id and e.employee_number = 'DEV-001'
    );
  else
    insert into public.hr_core_employees (employee_number, code, first_name, last_name, is_active)
    select 'DEV-001', 'DEV-001', 'Erika', 'DevUser', true
    where not exists (
      select 1 from public.hr_core_employees e
      where e.employee_number = 'DEV-001'
    );
  end if;

end $$;
