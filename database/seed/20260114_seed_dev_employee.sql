-- ============================================================
-- Seed: minimal DEV employee (DEV-001) + link to given auth user
-- ============================================================

do $$
declare
  v_tenant uuid;
  v_user uuid;
  v_emp_id uuid;
begin
  select id into v_tenant
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  select id into v_user
  from auth.users
  where lower(email) = lower('erika.musterfrau@example.com')
  limit 1;

  if v_user is null then
    raise exception 'Auth user not found (erika.musterfrau@example.com)';
  end if;

  -- If DEV-001 exists, update; else insert
  select id into v_emp_id
  from public.hr_core_employees
  where tenant_id = v_tenant and employee_number = 'DEV-001'
  limit 1;

  if v_emp_id is null then
    insert into public.hr_core_employees (tenant_id, employee_number, code, first_name, last_name, email, is_active, user_id, has_login)
    values (v_tenant, 'DEV-001', 'DEV-001', 'Erika', 'Musterfrau', 'erika.musterfrau@example.com', true, v_user, true)
    returning id into v_emp_id;
  else
    update public.hr_core_employees
    set user_id = v_user,
        email = 'erika.musterfrau@example.com',
        first_name = coalesce(first_name, 'Erika'),
        last_name  = coalesce(last_name, 'Münch'),
        is_active  = coalesce(is_active, true),
        has_login  = true
    where id = v_emp_id;
  end if;

  raise notice 'Seeded employee DEV-001 id=% tenant=% user=%', v_emp_id, v_tenant, v_user;
end $$;
