create or replace function public.planning_seed_planning_types_from_system_types(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  select
    p_tenant,
    spt.code,
    spt.label_default,
    spt.allows_project,
    true
  from public.system_planning_types spt
  on conflict (tenant_id, code) do update
  set
    label = excluded.label,
    is_project = excluded.is_project,
    is_active = excluded.is_active,
    updated_at = now();
end;
$$;

revoke all on function public.planning_seed_planning_types_from_system_types(uuid) from public;
grant execute on function public.planning_seed_planning_types_from_system_types(uuid) to authenticated;
