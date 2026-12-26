-- Phase A / Step 2
-- Option A Planning Types: system types + tenant overrides + custom types + default + resolved view

begin;

-- ---------------------------------------------------------------------
-- 1) system_planning_types (global)
-- ---------------------------------------------------------------------
create table if not exists public.system_planning_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_default text not null,
  allows_project boolean not null default false,
  is_active_system boolean not null default true,
  sort_order_default int not null default 100,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2) tenant_planning_type_settings (per tenant, per system type)
-- ---------------------------------------------------------------------
create table if not exists public.tenant_planning_type_settings (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  system_type_id uuid not null references public.system_planning_types(id) on delete cascade,
  is_enabled boolean not null default true,
  is_favorite boolean not null default false,
  label_override text null,
  sort_order_override int null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, system_type_id)
);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname='set_tenant_planning_type_settings_updated_at') then
    create trigger set_tenant_planning_type_settings_updated_at
    before update on public.tenant_planning_type_settings
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.tenant_planning_type_settings enable row level security;

drop policy if exists "tenant_planning_type_settings: all own" on public.tenant_planning_type_settings;
create policy "tenant_planning_type_settings: all own"
  on public.tenant_planning_type_settings
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

-- ---------------------------------------------------------------------
-- 3) tenant_custom_planning_types
-- ---------------------------------------------------------------------
create table if not exists public.tenant_custom_planning_types (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text null,
  label text not null,
  allows_project boolean not null default false,
  is_enabled boolean not null default true,
  is_favorite boolean not null default false,
  sort_order int not null default 1000,
  created_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_tenant_custom_planning_types_tenant_code
  on public.tenant_custom_planning_types(tenant_id, code)
  where code is not null;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname='set_tenant_custom_planning_types_updated_at') then
    create trigger set_tenant_custom_planning_types_updated_at
    before update on public.tenant_custom_planning_types
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.tenant_custom_planning_types enable row level security;

drop policy if exists "tenant_custom_planning_types: all own" on public.tenant_custom_planning_types;
create policy "tenant_custom_planning_types: all own"
  on public.tenant_custom_planning_types
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

-- ---------------------------------------------------------------------
-- 4) tenant_planning_settings (default type)
-- ---------------------------------------------------------------------
create table if not exists public.tenant_planning_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  default_type_kind text not null,
  default_system_type_id uuid null references public.system_planning_types(id) on delete set null,
  default_custom_type_id uuid null references public.tenant_custom_planning_types(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.tenant_planning_settings
  drop constraint if exists tenant_planning_settings_default_kind_check;

alter table public.tenant_planning_settings
  add constraint tenant_planning_settings_default_kind_check
  check (default_type_kind in ('SYSTEM','CUSTOM'));

alter table public.tenant_planning_settings
  drop constraint if exists tenant_planning_settings_default_ref_check;

alter table public.tenant_planning_settings
  add constraint tenant_planning_settings_default_ref_check
  check (
    (default_type_kind='SYSTEM' and default_system_type_id is not null and default_custom_type_id is null)
    or
    (default_type_kind='CUSTOM' and default_custom_type_id is not null and default_system_type_id is null)
  );

do $$
begin
  if not exists (select 1 from pg_trigger where tgname='set_tenant_planning_settings_updated_at') then
    create trigger set_tenant_planning_settings_updated_at
    before update on public.tenant_planning_settings
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.tenant_planning_settings enable row level security;

drop policy if exists "tenant_planning_settings: all own" on public.tenant_planning_settings;
create policy "tenant_planning_settings: all own"
  on public.tenant_planning_settings
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

-- ---------------------------------------------------------------------
-- 5) Seeds: system types (idempotent)
-- Codes are uppercase to be stable identifiers.
-- ---------------------------------------------------------------------
insert into public.system_planning_types(code, label_default, allows_project, sort_order_default)
values
  ('SICK',        'Krank',            false, 10),
  ('VACATION',    'Urlaub',           false, 20),
  ('BUSINESS_TRIP','Dienstreise',     false, 30),
  ('TRAINING',    'Schulung/Seminar', false, 40),
  ('FLEX',        'Gleitzeit',        false, 50),
  ('OFFICE',      'Büro',             true,  60),
  ('SITE',        'Baustelle',        true,  70),
  ('HOME_OFFICE', 'Homeoffice',       true,  80)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
-- 6) Tenant init: create settings rows for all tenants + system types (idempotent)
-- ---------------------------------------------------------------------
insert into public.tenant_planning_type_settings(tenant_id, system_type_id, is_enabled, is_favorite)
select t.id, s.id, true, false
from public.tenants t
cross join public.system_planning_types s
where not exists (
  select 1
  from public.tenant_planning_type_settings x
  where x.tenant_id = t.id and x.system_type_id = s.id
);

-- ---------------------------------------------------------------------
-- 7) Tenant default: set OFFICE if not set (idempotent)
-- ---------------------------------------------------------------------
insert into public.tenant_planning_settings(tenant_id, default_type_kind, default_system_type_id, default_custom_type_id)
select t.id, 'SYSTEM', s.id, null
from public.tenants t
join public.system_planning_types s on s.code='OFFICE'
where not exists (select 1 from public.tenant_planning_settings ps where ps.tenant_id=t.id);

-- ---------------------------------------------------------------------
-- 8) Resolved view (types for UI)
-- ---------------------------------------------------------------------
create or replace view public.tenant_planning_types_resolved as
select
  ts.tenant_id,
  'SYSTEM'::text as type_kind,
  s.id as type_id,
  s.id as system_type_id,
  null::uuid as custom_type_id,
  s.code,
  coalesce(ts.label_override, s.label_default) as label,
  s.allows_project,
  ts.is_enabled,
  ts.is_favorite,
  coalesce(ts.sort_order_override, s.sort_order_default) as sort_order
from public.tenant_planning_type_settings ts
join public.system_planning_types s on s.id = ts.system_type_id

union all

select
  ct.tenant_id,
  'CUSTOM'::text as type_kind,
  ct.id as type_id,
  null::uuid as system_type_id,
  ct.id as custom_type_id,
  coalesce(ct.code, 'CUSTOM') as code,
  ct.label,
  ct.allows_project,
  ct.is_enabled,
  ct.is_favorite,
  ct.sort_order
from public.tenant_custom_planning_types ct;

commit;
