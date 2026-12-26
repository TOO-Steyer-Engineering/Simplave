-- Phase 3 / Fix: ensure employees.tenant_id is auto-set for inserts (required for RLS policies)

-- Make sure helper exists (safe to re-define)
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
as $$
  select tenant_id
  from public.profiles
  where id = auth.uid()
  limit 1
$$;

grant execute on function public.current_tenant_id() to authenticated;

-- Ensure tenant_id gets set automatically on INSERT
alter table public.employees
  alter column tenant_id set default public.current_tenant_id();

-- (Optional safety) if there are any legacy rows with NULL tenant_id in dev, fill them
-- This is best-effort and only applies if exactly one tenant exists.
do $$
declare
  v_single_tenant uuid;
begin
  select id into v_single_tenant
  from public.tenants
  limit 1;

  if v_single_tenant is not null then
    update public.employees
    set tenant_id = v_single_tenant
    where tenant_id is null;
  end if;
end $$;
