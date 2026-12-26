-- Seed planning_types for every tenant/system_planning_type
-- and ensure tenant_planning_type_settings exist + enabled.
-- Idempotent via ON CONFLICT.

insert into public.planning_types (tenant_id, code, label, is_project, is_active)
select
  t.id as tenant_id,
  s.code,
  s.label_default as label,
  s.allows_project as is_project,
  true as is_active
from public.tenants t
cross join public.system_planning_types s
on conflict (tenant_id, code) do update
set
  label = excluded.label,
  is_project = excluded.is_project,
  is_active = excluded.is_active,
  updated_at = now();

insert into public.tenant_planning_type_settings (
  tenant_id,
  system_type_id,
  is_enabled,
  is_favorite,
  label_override,
  sort_order_override
)
select
  t.id as tenant_id,
  s.id as system_type_id,
  true as is_enabled,
  false as is_favorite,
  null as label_override,
  null as sort_order_override
from public.tenants t
cross join public.system_planning_types s
on conflict (tenant_id, system_type_id) do update
set
  is_enabled = true,
  updated_at = now();

create or replace function public.tenants_after_insert_seed_planning()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select
    new.id as tenant_id,
    s.code,
    s.label_default as label,
    s.allows_project as is_project,
    true as is_active
  from public.system_planning_types s
  on conflict (tenant_id, code) do update
  set
    label = excluded.label,
    is_project = excluded.is_project,
    is_active = excluded.is_active,
    updated_at = now();

  insert into public.tenant_planning_type_settings (
    tenant_id,
    system_type_id,
    is_enabled,
    is_favorite,
    label_override,
    sort_order_override
  )
  select
    new.id as tenant_id,
    s.id as system_type_id,
    true as is_enabled,
    false as is_favorite,
    null as label_override,
    null as sort_order_override
  from public.system_planning_types s
  on conflict (tenant_id, system_type_id) do update
  set
    is_enabled = true,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists tenants_after_insert_seed_planning on public.tenants;
create trigger tenants_after_insert_seed_planning
after insert on public.tenants
for each row
execute function public.tenants_after_insert_seed_planning();
