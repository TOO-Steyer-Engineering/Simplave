-- CORE INIT MIGRATION (Supabase / Postgres)

create extension if not exists "pgcrypto";
create schema if not exists app;


-- =========================
-- Tenants & Settings
-- =========================
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  legal_name text,
  address_line1 text,
  address_line2 text,
  postal_code text,
  city text,
  country_code text,
  tax_id text,
  vat_id text,
  phone text,
  email text,
  website text,
  logo_url text,
  document_header text,
  document_footer text,
  primary_color text,
  default_locale text not null default 'de',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  module_key text not null,
  is_enabled boolean not null default true,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, module_key)
);

-- =========================
-- Org structure
-- =========================
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  address_line1 text,
  address_line2 text,
  postal_code text,
  city text,
  country_code text,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

-- =========================
-- Users (profiles) & Employees
-- =========================
create table if not exists public.profiles (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  email text,
  display_name text,
  locale text,
  theme text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function app.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id
  from public.profiles
  where id = auth.uid()
$$;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,

  employee_number text,
  first_name text not null,
  last_name text not null,

  work_email text,
  phone text,

  department_id uuid references public.departments(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,

  manager_employee_id uuid references public.employees(id) on delete set null,

  is_global boolean not null default false,
  has_login boolean not null default false,

  user_id uuid unique,

  status text not null default 'active',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (tenant_id, employee_number)
);

-- =========================
-- Roles & Permissions
-- =========================
create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  description text
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table if not exists public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, role_id)
);

create table if not exists public.user_permission_overrides (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  is_granted boolean not null default true,
  reason text,
  valid_until timestamptz,
  created_at timestamptz not null default now()
);

-- =========================
-- Custom Fields
-- =========================
create table if not exists public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  module_key text not null,
  entity_key text not null,
  field_key text not null,
  label text not null,
  field_type text not null,
  is_required boolean not null default false,
  is_active boolean not null default true,
  options jsonb,
  manage_permission_key text,
  view_permission_key text,
  created_at timestamptz not null default now(),
  unique (tenant_id, module_key, entity_key, field_key)
);

create table if not exists public.custom_field_values (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  custom_field_id uuid not null references public.custom_fields(id) on delete cascade,
  record_id uuid not null,
  value_text text,
  value_number numeric,
  value_bool boolean,
  value_date date,
  value_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (custom_field_id, record_id)
);

-- =========================
-- Audit & Versioning (foundation)
-- =========================
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  actor_user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_key text not null,
  entity_id uuid not null,
  changes jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.object_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_key text not null,
  entity_id uuid not null,
  version_number int not null,
  snapshot jsonb not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (entity_key, entity_id, version_number)
);

-- =========================
-- RLS
-- =========================
alter table public.tenants enable row level security;
alter table public.tenant_settings enable row level security;
alter table public.entitlements enable row level security;
alter table public.locations enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_permission_overrides enable row level security;
alter table public.custom_fields enable row level security;
alter table public.custom_field_values enable row level security;
alter table public.audit_log enable row level security;
alter table public.object_versions enable row level security;

-- Basic tenant isolation policies

create policy "tenant_settings: select own"
on public.tenant_settings for select
using (tenant_id = app.current_tenant_id());

create policy "tenant_settings: update own"
on public.tenant_settings for update
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "entitlements: select own"
on public.entitlements for select
using (tenant_id = app.current_tenant_id());

create policy "locations: all own"
on public.locations for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "departments: all own"
on public.departments for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "profiles: select own tenant"
on public.profiles for select
using (tenant_id = app.current_tenant_id());

create policy "profiles: update self"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "employees: all own"
on public.employees for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "roles: all own"
on public.roles for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "role_permissions: select own"
on public.role_permissions for select
using (
  exists (
    select 1
    from public.roles r
    where r.id = role_permissions.role_id
      and r.tenant_id = app.current_tenant_id()
  )
);

create policy "user_roles: all own"
on public.user_roles for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "user_permission_overrides: all own"
on public.user_permission_overrides for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "custom_fields: all own"
on public.custom_fields for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "custom_field_values: all own"
on public.custom_field_values for all
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id());

create policy "audit_log: select own"
on public.audit_log for select
using (tenant_id = app.current_tenant_id());

create policy "object_versions: select own"
on public.object_versions for select
using (tenant_id = app.current_tenant_id());

create policy "permissions: read all"
on public.permissions for select
using (true);
