-- BOOTSTRAP VIA LICENSE KEY (MVP)

-- 1) License keys table
create table if not exists public.license_keys (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  label text,
  is_used boolean not null default false,
  used_at timestamptz,
  used_by uuid, -- auth.uid()
  used_tenant_id uuid references public.tenants(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.license_keys enable row level security;

-- NOTE: No RLS policies on purpose.
-- The only way to consume a license is via the RPC function below (security definer).


-- 2) Seed minimal permissions set (global)
insert into public.permissions (key, description) values
  ('settings.manage', 'Manage tenant settings'),
  ('roles.manage', 'Manage roles and permissions'),
  ('users.manage', 'Manage users/profiles'),
  ('hr.manage', 'Full HR access'),
  ('finance.manage', 'Full Finance access'),
  ('projects.manage', 'Full Projects access'),
  ('custom_fields.manage', 'Manage custom fields'),
  ('audit.read', 'Read audit log')
on conflict (key) do nothing;


-- 3) Bootstrap function (creates tenant + settings + entitlements + roles + profile)
create or replace function app.bootstrap_with_license(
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

  -- Validate license key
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

  -- Create tenant
  insert into public.tenants (name)
  values (trim(p_company_name))
  returning id into v_tenant_id;

  -- Create default tenant settings
  insert into public.tenant_settings (tenant_id, legal_name, default_locale)
  values (v_tenant_id, trim(p_company_name), 'de');

  -- Enable base modules (you can change keys later)
  insert into public.entitlements (tenant_id, module_key, is_enabled)
  values
    (v_tenant_id, 'core_hr', true),
    (v_tenant_id, 'core_finance', true)
  on conflict (tenant_id, module_key) do nothing;

  -- Create default roles (tenant scoped)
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

  -- Assign permissions to roles
  -- Admin gets everything in our minimal set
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

  -- Employee gets no management permissions by default (MVP)
  -- (We add read permissions later when we define actual HR/Finance reads)

  -- Create profile for current user
  insert into public.profiles (id, tenant_id, display_name, is_active)
  values (v_user_id, v_tenant_id, p_display_name, true)
  on conflict (id) do update set
    tenant_id = excluded.tenant_id,
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    updated_at = now();

  -- Make user admin
  insert into public.user_roles (tenant_id, user_id, role_id)
  values (v_tenant_id, v_user_id, v_role_admin)
  on conflict do nothing;

  -- Mark license as used
  update public.license_keys
  set is_used = true,
      used_at = now(),
      used_by = v_user_id,
      used_tenant_id = v_tenant_id
  where id = v_key_id;

  return v_tenant_id;
end;
$$;

-- Allow authenticated users to call the function (Supabase convention)
grant execute on function app.bootstrap_with_license(text, text, text) to authenticated;
