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

  -- Fallback: if profiles.email is empty, take auth.users.email
  if v_email is null or btrim(v_email) = '' then
    select u.email into v_email
    from auth.users u
    where u.id = p_profile_id;

    -- Backfill profiles.email (optional cleanliness)
    if v_email is not null and btrim(v_email) <> '' then
      update public.profiles p
      set email = v_email, updated_at = now()
      where p.id = p_profile_id
        and (p.email is null or btrim(p.email) = '');
    end if;
  end if;

  -- Planning defaults
  perform public.planning_seed_defaults_for_tenant(v_tenant);

  -- Ensure employee exists for this login/profile
  v_display := coalesce(nullif(btrim(v_display), ''), 'User');

  v_first := nullif(btrim(split_part(v_display, ' ', 1)), '');
  v_last  := nullif(btrim(substr(v_display, length(split_part(v_display, ' ', 1)) + 2)), '');

  if v_first is null then
    v_first := 'User';
  end if;

  -- Improvement: if display_name has only one word -> last_name = '-'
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

  -- If employee exists already, fill missing fields (idempotent)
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

  -- Sync planning_people
  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

-- Backfill for existing profiles (idempotent)
do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform public.bootstrap_seed_planning_and_employee_for_profile(r.id);
  end loop;
end
$$;
