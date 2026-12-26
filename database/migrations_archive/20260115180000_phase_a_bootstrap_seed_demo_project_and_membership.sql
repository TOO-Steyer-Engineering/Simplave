create or replace function public.bootstrap_seed_demo_project_for_tenant(p_tenant uuid, p_employee_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_id uuid;
begin
  if p_tenant is null or p_employee_id is null then
    return;
  end if;

  select pr.id
    into v_project_id
  from public.projects pr
  where pr.tenant_id = p_tenant
    and pr.code = 'DEV-P1'
  limit 1;

  if v_project_id is null then
    insert into public.projects (tenant_id, code, name, is_active)
    values (p_tenant, 'DEV-P1', 'Demo Projekt DEV-P1', true)
    returning id into v_project_id;
  end if;

  insert into public.project_members (tenant_id, project_id, employee_id, created_by, member_role)
  values (p_tenant, v_project_id, p_employee_id, null, 'worker')
  on conflict do nothing;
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

  update public.employees e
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
  from public.employees e
  where e.tenant_id = v_tenant
    and e.user_id = p_profile_id
  limit 1;

  perform public.bootstrap_seed_demo_project_for_tenant(v_tenant, v_employee_id);

  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform public.bootstrap_seed_planning_and_employee_for_profile(r.id);
  end loop;
end
$$;

revoke all on function public.bootstrap_seed_demo_project_for_tenant(uuid,uuid) from public;
revoke all on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) from public;
grant execute on function public.bootstrap_seed_planning_and_employee_for_profile(uuid) to authenticated;
