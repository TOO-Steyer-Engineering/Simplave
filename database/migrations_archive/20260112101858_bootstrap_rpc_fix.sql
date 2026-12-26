-- Move bootstrap function to public schema for RPC

drop function if exists app.bootstrap_with_license(text, text, text);

create or replace function public.bootstrap_with_license(
  p_license_key text,
  p_company_name text,
  p_display_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_tenant_id uuid;
  v_key_id uuid;

  v_role_admin uuid;
  v_role_hr uuid;
  v_role_finance uuid;
  v_role_employee uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select id into v_key_id
  from public.license_keys
  where license_key = p_license_key
    and is_used = false
  limit 1;

  if v_key_id is null then
    raise exception 'Invalid or already used license key';
  end if;

  if p_company_name is null or length(trim(p_company_name)) < 2 then
    raise exception 'Company name is required';
  end if;

  insert into public.tenants (name)
  values (trim(p_company_name))
  returning id into v_tenant_id;

  insert into public.tenant_settings (tenant_id, legal_name, default_locale)
  values (v_tenant_id, trim(p_company_name), 'de');

  insert into public.entitlements (tenant_id, module_key, is_enabled)
  values
    (v_tenant_id, 'core_hr', true),
    (v_tenant_id, 'core_finance', true)
  on conflict (tenant_id, module_key) do nothing;

  insert into public.roles (tenant_id, name, is_system)
  values
    (v_tenant_id, 'IT/Admin', true),
    (v_tenant_id, 'HR', true),
    (v_tenant_id, 'Finance', true),
    (v_tenant_id, 'Employee', true)
  on conflict (tenant_id, name) do nothing;

  select id into v_role_admin from public.roles where tenant_id = v_tenant_id and name = 'IT/Admin' limit 1;
  select id into v_role_hr from public.roles where tenant_id = v_tenant_id and name = 'HR' limit 1;
  select id into v_role_finance from public.roles where tenant_id = v_tenant_id and name = 'Finance' limit 1;
  select id into v_role_employee from public.roles where tenant_id = v_tenant_id and name = 'Employee' limit 1;

  insert into public.role_permissions (role_id, permission_id)
  select v_role_admin, p.id
  from public.permissions p
  where p.key in (
    'settings.manage','roles.manage','users.manage','hr.manage','finance.manage','projects.manage','custom_fields.manage','audit.read'
  )
  on conflict do nothing;

  insert into public.role_permissions (role_id, permission_id)
  select v_role_hr, p.id
  from public.permissions p
  where p.key in ('hr.manage','audit.read')
  on conflict do nothing;

  insert into public.role_permissions (role_id, permission_id)
  select v_role_finance, p.id
  from public.permissions p
  where p.key in ('finance.manage','audit.read')
  on conflict do nothing;

  insert into public.profiles (id, tenant_id, display_name, is_active)
  values (v_user_id, v_tenant_id, p_display_name, true)
  on conflict (id) do update set
    tenant_id = excluded.tenant_id,
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    updated_at = now();

  insert into public.user_roles (tenant_id, user_id, role_id)
  values (v_tenant_id, v_user_id, v_role_admin)
  on conflict do nothing;

  update public.license_keys
  set is_used = true,
      used_at = now(),
      used_by = v_user_id,
      used_tenant_id = v_tenant_id
  where id = v_key_id;

  return v_tenant_id;
end;
$$;

grant execute on function public.bootstrap_with_license(text, text, text) to authenticated;
