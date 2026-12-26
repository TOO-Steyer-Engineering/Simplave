create or replace function public.bootstrap_seed_planning_and_employee_for_profile(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_display text;
  v_first text;
  v_last text;
  v_code text;
  v_email text;
begin
  select tenant_id, display_name, email
    into v_tenant, v_display, v_email
  from public.profiles
  where id = p_profile_id;

  if v_tenant is null then
    return;
  end if;

  -- 1) Planning defaults (PROJECT + all 8 system types enabled)
  perform public.planning_seed_defaults_for_tenant(v_tenant);

  -- 2) Ensure employee exists for this login/profile
  v_display := coalesce(nullif(btrim(v_display), ''), 'User');
  v_first := nullif(btrim(split_part(v_display, ' ', 1)), '');
  v_last  := nullif(btrim(substr(v_display, length(split_part(v_display, ' ', 1)) + 2)), '');

  if v_first is null then v_first := 'User'; end if;
  if v_last is null then v_last := ''; end if;

  v_code := 'EMP-' || upper(substr(replace(p_profile_id::text, '-', ''), 1, 8));

  insert into public.employees (
    tenant_id,
    employee_number,
    first_name,
    last_name,
    work_email,
    email,
    code,
    status,
    is_active,
    has_login,
    user_id
  )
  select
    v_tenant,
    null,
    v_first,
    v_last,
    v_email,
    v_email,
    v_code,
    'active',
    true,
    true,
    p_profile_id
  where not exists (
    select 1
    from public.employees e
    where e.tenant_id = v_tenant
      and e.user_id = p_profile_id
  );

  -- 3) Sync planning_people from employees
  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

create or replace function public.trg_profiles_after_insert_seed_planning_and_employee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.bootstrap_seed_planning_and_employee_for_profile(new.id);
  return new;
end;
$$;

drop trigger if exists profiles_after_insert_seed_planning_and_employee on public.profiles;
create trigger profiles_after_insert_seed_planning_and_employee
after insert on public.profiles
for each row
execute function public.trg_profiles_after_insert_seed_planning_and_employee();

-- Backfill: run once for existing profiles (idempotent)
do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform public.bootstrap_seed_planning_and_employee_for_profile(r.id);
  end loop;
end
$$;

revoke all on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) from public;
grant execute on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) to authenticated;

revoke all on function public.trg_profiles_after_insert_seed_planning_and_employee() from public;
