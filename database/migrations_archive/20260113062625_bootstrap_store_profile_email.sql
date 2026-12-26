-- Phase 3: store auth email into profiles during bootstrap

drop function if exists public.bootstrap_with_license(text, text, text);

create function public.bootstrap_with_license(
  p_license_key text,
  p_company_name text,
  p_display_name text
)
returns json
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_license_id uuid;

  v_admin_role_id uuid;
  v_hr_role_id uuid;

  v_email text := nullif(current_setting('request.jwt.claim.email', true), '');
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- 1) License lookup + consume
  select id into v_license_id
  from public.license_keys
  where license_key = p_license_key
    and is_used = false
  limit 1;

  if v_license_id is null then
    raise exception 'Invalid or already used license key';
  end if;

  -- 2) Create tenant
  insert into public.tenants (name)
  values (p_company_name)
  returning id into v_tenant_id;

  -- 3) Create profile (NOW incl. email)
  insert into public.profiles (id, tenant_id, display_name, email)
  values (v_user_id, v_tenant_id, p_display_name, v_email);

  -- 4) Create admin role (tenant-scoped) if missing
  select id into v_admin_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'admin'
  limit 1;

  if v_admin_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'admin')
    returning id into v_admin_role_id;
  end if;

  -- 5) Create hr role (tenant-scoped) if missing
  select id into v_hr_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'hr'
  limit 1;

  if v_hr_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'hr')
    returning id into v_hr_role_id;
  end if;

  -- 6) Assign admin role to bootstrapping user (idempotent)
  insert into public.user_roles (tenant_id, user_id, role_id)
  select v_tenant_id, v_user_id, v_admin_role_id
  where not exists (
    select 1 from public.user_roles
    where tenant_id = v_tenant_id
      and user_id = v_user_id
      and role_id = v_admin_role_id
  );

  -- 7) Mark license used
  update public.license_keys
  set is_used = true,
      used_at = now()
  where id = v_license_id;

  return json_build_object(
    'tenant_id', v_tenant_id,
    'profile_id', v_user_id,
    'admin_role_id', v_admin_role_id,
    'hr_role_id', v_hr_role_id
  );
end;
$$;

grant execute on function public.bootstrap_with_license(text, text, text) to anon, authenticated;
