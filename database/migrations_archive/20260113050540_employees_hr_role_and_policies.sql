-- Phase 3 / Step 2: employees policies -> admin OR hr can write
-- NOTE: roles are tenant-scoped (tenant_id NOT NULL). We CANNOT insert global roles here.
-- The 'hr' role will be created per-tenant inside the bootstrap RPC in the next step.

alter table public.employees enable row level security;

-- drop old write policies (from step 1)
drop policy if exists employees_insert_admin on public.employees;
drop policy if exists employees_update_admin on public.employees;
drop policy if exists employees_delete_admin on public.employees;

-- drop these too if this file was edited/re-run previously
drop policy if exists employees_insert_admin_or_hr on public.employees;
drop policy if exists employees_update_admin_or_hr on public.employees;
drop policy if exists employees_delete_admin_or_hr on public.employees;

create policy employees_insert_admin_or_hr
on public.employees
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('hr'))
);

create policy employees_update_admin_or_hr
on public.employees
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('hr'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('hr'))
);

create policy employees_delete_admin_or_hr
on public.employees
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('hr'))
);
