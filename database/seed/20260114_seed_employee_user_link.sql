-- ============================================================
-- Phase 5 / Step 2.4.3
-- Link DEV auth user to DEV employee (DEV-001)
-- ============================================================

do $$
declare
  v_user_id uuid;
  v_tenant_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower('erika.musterfrau@example.com')
  limit 1;

  if v_user_id is null then
    raise exception 'DEV auth user not found (email erika.musterfrau@example.com)';
  end if;

  select id into v_tenant_id
  from public.tenants
  order by created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  update public.hr_core_employees
  set user_id = v_user_id
  where tenant_id = v_tenant_id
    and employee_number = 'DEV-001';
end $$;
