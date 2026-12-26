create or replace function public.planning_system_type_catalog(
  p_only_enabled boolean default true
)
returns table (
  system_type_id uuid,
  code text,
  label text,
  allows_project boolean,
  sort_order integer,
  is_enabled boolean,
  is_favorite boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    raise exception 'ERR_TENANT_REQUIRED';
  end if;

  return query
  select
    spt.id as system_type_id,
    spt.code,
    coalesce(tpts.label_override, spt.label_default) as label,
    spt.allows_project,
    coalesce(tpts.sort_order_override, spt.sort_order_default) as sort_order,
    coalesce(tpts.is_enabled, true) as is_enabled,
    coalesce(tpts.is_favorite, false) as is_favorite
  from public.system_planning_types spt
  left join public.tenant_planning_type_settings tpts
    on tpts.tenant_id = v_tenant
   and tpts.system_type_id = spt.id
  where (not p_only_enabled) or coalesce(tpts.is_enabled, true) = true
  order by coalesce(tpts.sort_order_override, spt.sort_order_default), spt.code;
end;
$$;

revoke all on function public.planning_system_type_catalog(boolean) from public;
grant execute on function public.planning_system_type_catalog(boolean) to authenticated;
