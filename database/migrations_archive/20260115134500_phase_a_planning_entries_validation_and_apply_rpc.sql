-- Phase A / Step 4
-- - planning_entries validation trigger (enabled + allows_project + location_id set)
-- - RPC planning_apply_range_days (range upsert)
-- Notes:
-- - Keeps legacy type_id column for now (cleanup later)
-- - Uses tenant_planning_type_settings + system_planning_types and tenant_custom_planning_types

begin;

-- ---------------------------------------------------------------------
-- 1) Helper: resolve type enabled + allows_project
-- ---------------------------------------------------------------------
create or replace function public.resolve_planning_type(
  p_tenant_id uuid,
  p_type_kind text,
  p_system_type_id uuid,
  p_custom_type_id uuid
)
returns table(
  is_enabled boolean,
  allows_project boolean
)
language sql
stable
as $$
  select
    case
      when p_type_kind = 'SYSTEM' then coalesce(ts.is_enabled, false)
      when p_type_kind = 'CUSTOM' then coalesce(ct.is_enabled, false)
      else false
    end as is_enabled,
    case
      when p_type_kind = 'SYSTEM' then coalesce(st.allows_project, false)
      when p_type_kind = 'CUSTOM' then coalesce(ct.allows_project, false)
      else false
    end as allows_project
  from (select 1) x
  left join public.system_planning_types st
    on (p_type_kind='SYSTEM' and st.id = p_system_type_id)
  left join public.tenant_planning_type_settings ts
    on (p_type_kind='SYSTEM' and ts.tenant_id = p_tenant_id and ts.system_type_id = p_system_type_id)
  left join public.tenant_custom_planning_types ct
    on (p_type_kind='CUSTOM' and ct.tenant_id = p_tenant_id and ct.id = p_custom_type_id);
$$;

-- ---------------------------------------------------------------------
-- 2) Trigger function: validate + set location_id
-- ---------------------------------------------------------------------
create or replace function public.planning_entries_validate_and_set_location()
returns trigger
language plpgsql
as $fn$
declare
  v_emp_tenant uuid;
  v_emp_location uuid;
  v_proj_tenant uuid;
  v_enabled boolean;
  v_allows_project boolean;
begin
  -- Tenant consistency: employee
  select e.tenant_id, e.location_id
    into v_emp_tenant, v_emp_location
  from public.employees e
  where e.id = new.employee_id;

  if v_emp_tenant is null then
    raise exception 'ERR_EMPLOYEE_NOT_FOUND';
  end if;

  if v_emp_tenant <> new.tenant_id then
    raise exception 'ERR_TENANT_MISMATCH_EMPLOYEE';
  end if;

  -- Tenant consistency: project (if set)
  if new.project_id is not null then
    select p.tenant_id into v_proj_tenant
    from public.projects p
    where p.id = new.project_id;

    if v_proj_tenant is null then
      raise exception 'ERR_PROJECT_NOT_FOUND';
    end if;

    if v_proj_tenant <> new.tenant_id then
      raise exception 'ERR_TENANT_MISMATCH_PROJECT';
    end if;
  end if;

  -- Set location_id from employee if missing
  if new.location_id is null then
    new.location_id := v_emp_location;
  end if;

  -- Type reference consistency
  if new.type_kind not in ('SYSTEM','CUSTOM') then
    raise exception 'ERR_TYPE_KIND_INVALID';
  end if;

  if new.type_kind = 'SYSTEM' then
    if new.system_type_id is null or new.custom_type_id is not null then
      raise exception 'ERR_TYPE_REFERENCE_INVALID';
    end if;
  else
    if new.custom_type_id is null or new.system_type_id is not null then
      raise exception 'ERR_TYPE_REFERENCE_INVALID';
    end if;
  end if;

  -- Resolve enabled + allows_project
  select r.is_enabled, r.allows_project
    into v_enabled, v_allows_project
  from public.resolve_planning_type(new.tenant_id, new.type_kind, new.system_type_id, new.custom_type_id) r;

  if v_enabled is distinct from true then
    raise exception 'ERR_TYPE_DISABLED';
  end if;

  if new.project_id is not null and v_allows_project is distinct from true then
    raise exception 'ERR_PROJECT_NOT_ALLOWED_FOR_TYPE';
  end if;

  return new;
end;
$fn$;

-- Attach trigger (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'planning_entries_validate_and_set_location_trg'
  ) then
    create trigger planning_entries_validate_and_set_location_trg
      before insert or update on public.planning_entries
      for each row execute function public.planning_entries_validate_and_set_location();
  end if;
end$$;

-- ---------------------------------------------------------------------
-- 3) RPC: planning_apply_range_days
-- ---------------------------------------------------------------------
create or replace function public.planning_apply_range_days(
  p_employee_id uuid,
  p_date_from date,
  p_date_to date,
  p_type_kind text,
  p_system_type_id uuid,
  p_custom_type_id uuid,
  p_project_id uuid,
  p_note text
)
returns table(affected_count int)
language plpgsql
security definer
as $rpc$
declare
  v_tenant_id uuid;
  v_count int := 0;
  d date;
begin
  if p_date_from is null or p_date_to is null or p_date_from >= p_date_to then
    raise exception 'ERR_RANGE_INVALID';
  end if;

  v_tenant_id := app.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'ERR_NO_TENANT_CONTEXT';
  end if;

  d := p_date_from;
  while d < p_date_to loop
    insert into public.planning_entries(
      tenant_id,
      employee_id,
      work_date,
      type_kind,
      system_type_id,
      custom_type_id,
      project_id,
      note,
      created_by,
      created_at,
      updated_at
    )
    values (
      v_tenant_id,
      p_employee_id,
      d,
      p_type_kind,
      p_system_type_id,
      p_custom_type_id,
      p_project_id,
      p_note,
      auth.uid(),
      now(),
      now()
    )
    on conflict (tenant_id, work_date, employee_id)
    do update set
      type_kind     = excluded.type_kind,
      system_type_id= excluded.system_type_id,
      custom_type_id= excluded.custom_type_id,
      project_id    = excluded.project_id,
      note          = excluded.note,
      updated_at    = now();

    v_count := v_count + 1;
    d := d + 1;
  end loop;

  affected_count := v_count;
  return next;
end;
$rpc$;

-- Grant execute to authenticated (matches your existing patterns)
grant execute on function public.planning_apply_range_days(
  uuid, date, date, text, uuid, uuid, uuid, text
) to authenticated;

commit;
