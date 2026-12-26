create or replace function public.planning_seed_defaults_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Ensure a row for each system type exists; default enabled=true, favorite=false
  insert into public.tenant_planning_type_settings (
    tenant_id,
    system_type_id,
    is_enabled,
    is_favorite,
    label_override,
    sort_order_override
  )
  select
    p_tenant,
    spt.id,
    true,
    false,
    null,
    null
  from public.system_planning_types spt
  on conflict (tenant_id, system_type_id) do nothing;
end;
$$;

revoke all on function public.planning_seed_defaults_for_tenant(uuid) from public;
grant execute on function public.planning_seed_defaults_for_tenant(uuid) to authenticated;
