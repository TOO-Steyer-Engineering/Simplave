create or replace function public.planning_seed_defaults_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Ensure: planning_types (Option A needs type_id NOT NULL)
  insert into public.planning_types (tenant_id, code, label, is_project, is_active)
  values
    (p_tenant, 'PROJECT', 'Projekt', true, true)
  on conflict (tenant_id, code) do update
  set label = excluded.label,
      is_project = excluded.is_project,
      is_active = excluded.is_active,
      updated_at = now();

  -- Ensure: all system planning types enabled for this tenant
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
  on conflict (tenant_id, system_type_id) do update
  set is_enabled = true,
      updated_at = now();
end;
$$;

create or replace function public.planning_seed_defaults()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    raise exception 'current_tenant_id() is null. Use planning_seed_defaults_for_tenant(p_tenant).';
  end if;

  perform public.planning_seed_defaults_for_tenant(v_tenant);
end;
$$;

revoke all on function public.planning_seed_defaults_for_tenant(uuid) from public;
grant execute on function public.planning_seed_defaults_for_tenant(uuid) to authenticated;

revoke all on function public.planning_seed_defaults() from public;
grant execute on function public.planning_seed_defaults() to authenticated;
