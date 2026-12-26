create or replace function public.planning_people_sync_from_employees_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.planning_people (
    tenant_id,
    kind,
    employee_id,
    external_label,
    display_name,
    department_label,
    position_label,
    company_label,
    is_active,
    sort_order
  )
  select
    e.tenant_id,
    'EMPLOYEE'::public.planning_person_kind,
    e.id,
    null,
    coalesce(
      nullif(btrim(coalesce(e.first_name,'') || ' ' || coalesce(e.last_name,'')), ''),
      nullif(btrim(e.code), ''),
      nullif(btrim(e.employee_number), ''),
      e.id::text
    ),
    null,
    null,
    null,
    coalesce(e.is_active, true),
    null
  from public.employees e
  where e.tenant_id = p_tenant
  on conflict (tenant_id, employee_id)
  where employee_id is not null
  do update set
    kind = excluded.kind,
    display_name = excluded.display_name,
    is_active = excluded.is_active,
    updated_at = now();

  update public.planning_people p
  set is_active = false, updated_at = now()
  where p.tenant_id = p_tenant
    and p.kind = 'EMPLOYEE'
    and p.employee_id is not null
    and not exists (
      select 1
      from public.employees e
      where e.tenant_id = p_tenant
        and e.id = p.employee_id
    );
end;
$$;

create or replace function public.planning_people_sync_from_employees()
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
    raise exception 'current_tenant_id() is null. Use planning_people_sync_from_employees_for_tenant(p_tenant).';
  end if;

  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

revoke all on function public.planning_people_sync_from_employees_for_tenant(uuid) from public;
grant execute on function public.planning_people_sync_from_employees_for_tenant(uuid) to authenticated;

revoke all on function public.planning_people_sync_from_employees() from public;
grant execute on function public.planning_people_sync_from_employees() to authenticated;
