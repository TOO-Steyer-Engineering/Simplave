-- ============================================================
-- Seed: planning_types (idempotent)
-- Codes expected by UI:
--  - vacation
--  - sick
--  - flex
--  - project (is_project = true)
-- ============================================================

do $$
declare
  v_tenant uuid;
begin
  select id into v_tenant
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  -- vacation
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select v_tenant, 'vacation', 'Urlaub', false, true
  where not exists (
    select 1 from public.planning_types
    where tenant_id = v_tenant and code = 'vacation'
  );

  -- sick
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select v_tenant, 'sick', 'Krank', false, true
  where not exists (
    select 1 from public.planning_types
    where tenant_id = v_tenant and code = 'sick'
  );

  -- flex
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select v_tenant, 'flex', 'Gleitzeit', false, true
  where not exists (
    select 1 from public.planning_types
    where tenant_id = v_tenant and code = 'flex'
  );

  -- project (for project assignments)
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select v_tenant, 'project', 'Projekt', true, true
  where not exists (
    select 1 from public.planning_types
    where tenant_id = v_tenant and code = 'project'
  );

  raise notice 'Seeded planning_types for tenant %', v_tenant;
end $$;
