-- Phase 4 / Step 1: Employees Policies final
-- Goal:
-- - Tenant members can SELECT employees in their tenant
-- - Only admin OR hr can INSERT/UPDATE/DELETE employees (HR can delete too)

-- 0) Ensure RLS is enabled
alter table public.employees enable row level security;

-- 1) Drop ALL existing employees policies first (because some depend on has_role/is_admin/is_hr)
drop policy if exists employees_select_tenant on public.employees;

drop policy if exists employees_insert_admin on public.employees;
drop policy if exists employees_update_admin on public.employees;
drop policy if exists employees_delete_admin on public.employees;

drop policy if exists employees_insert_admin_or_hr on public.employees;
drop policy if exists employees_update_admin_or_hr on public.employees;
drop policy if exists employees_delete_admin_or_hr on public.employees;

drop policy if exists employees_insert_admin_hr on public.employees;
drop policy if exists employees_update_admin_hr on public.employees;
drop policy if exists employees_delete_admin_hr on public.employees;

-- 2) Drop helper functions that are safe to drop (no dependencies after policy drop)
drop function if exists public.is_admin();
drop function if exists public.is_hr();
drop function if exists public.has_role(text);

-- IMPORTANT:
-- Do NOT drop current_tenant_id() because employees.tenant_id DEFAULT depends on it.
-- Instead, we keep it and only CREATE OR REPLACE it (signature unchanged).

create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

grant execute on function public.current_tenant_id() to anon, authenticated;

-- Recreate has_role with the existing param name to avoid "cannot change input parameter name"
create function public.has_role(role_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and ur.tenant_id = public.current_tenant_id()
      and r.tenant_id = public.current_tenant_id()
      and r.name = role_name
  );
$$;

grant execute on function public.has_role(text) to anon, authenticated;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin');
$$;

grant execute on function public.is_admin() to anon, authenticated;

create function public.is_hr()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('hr');
$$;

grant execute on function public.is_hr() to anon, authenticated;

-- 3) Recreate policies (final)

-- 3.1) SELECT: any authenticated user in same tenant can read
create policy employees_select_tenant
on public.employees
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
);

-- 3.2) INSERT: admin OR hr, only into own tenant
create policy employees_insert_admin_hr
on public.employees
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr())
);

-- 3.3) UPDATE: admin OR hr, only within own tenant
create policy employees_update_admin_hr
on public.employees
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr())
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr())
);

-- 3.4) DELETE: admin OR hr, only within own tenant
create policy employees_delete_admin_hr
on public.employees
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr())
);
