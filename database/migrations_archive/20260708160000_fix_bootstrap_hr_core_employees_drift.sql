-- Fix: bootstrap_seed_planning_and_employee_for_profile (20260626210000) referenzierte
-- noch public.employees, obwohl die Tabelle in 20260207280000 hr_core_employees heißt.
-- Das brach die Ersteinrichtung (Profil-Trigger) mit „relation public.employees does not exist“ ab.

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
      nullif(btrim(coalesce(e.first_name, '') || ' ' || coalesce(e.last_name, '')), ''),
      nullif(btrim(e.code), ''),
      nullif(btrim(e.employee_number), ''),
      e.id::text
    ),
    null,
    null,
    null,
    coalesce(e.is_active, true),
    null
  from public.hr_core_employees e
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
      from public.hr_core_employees e
      where e.tenant_id = p_tenant
        and e.id = p.employee_id
    );
end;
$$;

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
  v_employee_id uuid;
begin
  select tenant_id, display_name, email
    into v_tenant, v_display, v_email
  from public.profiles
  where id = p_profile_id;

  if v_tenant is null then
    return;
  end if;

  perform public.seed_default_cost_centers_for_tenant(v_tenant);

  if v_email is null or btrim(v_email) = '' then
    select u.email into v_email
    from auth.users u
    where u.id = p_profile_id;

    if v_email is not null and btrim(v_email) <> '' then
      update public.profiles p
      set email = v_email, updated_at = now()
      where p.id = p_profile_id
        and (p.email is null or btrim(p.email) = '');
    end if;
  end if;

  perform public.planning_seed_defaults_for_tenant(v_tenant);

  v_display := coalesce(nullif(btrim(v_display), ''), 'User');

  v_first := nullif(btrim(split_part(v_display, ' ', 1)), '');
  v_last  := nullif(btrim(substr(v_display, length(split_part(v_display, ' ', 1)) + 2)), '');

  if v_first is null then
    v_first := 'User';
  end if;

  if v_last is null then
    v_last := '-';
  end if;

  v_code := 'EMP-' || upper(substr(replace(p_profile_id::text, '-', ''), 1, 8));

  insert into public.hr_core_employees (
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
    from public.hr_core_employees e
    where e.tenant_id = v_tenant
      and e.user_id = p_profile_id
  );

  update public.hr_core_employees e
  set
    last_name = case
      when (e.last_name is null or btrim(e.last_name) = '') then v_last
      else e.last_name
    end,
    email = coalesce(nullif(btrim(e.email), ''), v_email),
    work_email = coalesce(nullif(btrim(e.work_email), ''), v_email),
    updated_at = now()
  where e.tenant_id = v_tenant
    and e.user_id = p_profile_id;

  select e.id into v_employee_id
  from public.hr_core_employees e
  where e.tenant_id = v_tenant
    and e.user_id = p_profile_id
  limit 1;

  perform public.bootstrap_seed_demo_project_for_tenant(v_tenant, v_employee_id);

  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

revoke all on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) from public;
grant execute on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) to authenticated;

revoke all on function public.planning_people_sync_from_employees_for_tenant(uuid) from public;
grant execute on function public.planning_people_sync_from_employees_for_tenant(uuid) to authenticated;
