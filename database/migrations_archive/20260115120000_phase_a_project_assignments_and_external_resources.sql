-- Phase A / Step 1
-- - locations: add is_active
-- - project_members: ensure member_role exists (compat with existing RLS: project_lead/site_manager)
-- - project_external_resources: project-specific externals (display + forecast later)
-- - project_member_meta: project-specific comment (no filter)
-- - project_assignments: polymorph (EMPLOYEE / EXTERNAL), date ranges

begin;

-- ---------------------------------------------------------------------
-- 1) locations: add is_active
-- ---------------------------------------------------------------------
alter table public.locations
  add column if not exists is_active boolean not null default true;

create index if not exists locations_tenant_id_is_active_idx
  on public.locations (tenant_id, is_active);

-- ---------------------------------------------------------------------
-- 2) project_members: ensure member_role exists + compatible constraint
-- ---------------------------------------------------------------------
alter table public.project_members
  add column if not exists member_role text not null default 'worker';

alter table public.project_members
  drop constraint if exists project_members_member_role_check;

-- IMPORTANT: keep compatibility with existing logic using 'project_lead' and 'site_manager'
alter table public.project_members
  add constraint project_members_member_role_check
  check (member_role in ('worker','project_lead','site_manager','tpl','pl','bl'));

create index if not exists project_members_tenant_project_role_idx
  on public.project_members (tenant_id, project_id, member_role);

-- ---------------------------------------------------------------------
-- 3) project_external_resources
-- ---------------------------------------------------------------------
create table if not exists public.project_external_resources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,

  display_name text not null,
  company_name text null,
  job_title text null,
  comment text null,

  sort_order int not null default 1000,
  is_active boolean not null default true,

  created_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_external_resources_tenant_project_active_idx
  on public.project_external_resources (tenant_id, project_id, is_active);

create index if not exists project_external_resources_tenant_project_sort_idx
  on public.project_external_resources (tenant_id, project_id, sort_order);

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'set_project_external_resources_updated_at'
  ) then
    create trigger set_project_external_resources_updated_at
    before update on public.project_external_resources
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.project_external_resources enable row level security;

drop policy if exists "project_external_resources: all own" on public.project_external_resources;
create policy "project_external_resources: all own"
  on public.project_external_resources
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

-- ---------------------------------------------------------------------
-- 4) project_member_meta
-- ---------------------------------------------------------------------
create table if not exists public.project_member_meta (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,

  comment text null,

  updated_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (tenant_id, project_id, employee_id)
);

create index if not exists project_member_meta_tenant_project_idx
  on public.project_member_meta (tenant_id, project_id);

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'set_project_member_meta_updated_at'
  ) then
    create trigger set_project_member_meta_updated_at
    before update on public.project_member_meta
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.project_member_meta enable row level security;

drop policy if exists "project_member_meta: all own" on public.project_member_meta;
create policy "project_member_meta: all own"
  on public.project_member_meta
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

-- ---------------------------------------------------------------------
-- 5) project_assignments (polymorph EMPLOYEE/EXTERNAL)
-- ---------------------------------------------------------------------
create table if not exists public.project_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,

  assignee_kind text not null,
  employee_id uuid null references public.employees(id) on delete cascade,
  external_resource_id uuid null references public.project_external_resources(id) on delete cascade,

  date_from date not null,
  date_to date null, -- exclusive end; null = open ended

  note text null,

  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.project_assignments
  drop constraint if exists project_assignments_assignee_kind_check;

alter table public.project_assignments
  add constraint project_assignments_assignee_kind_check
  check (assignee_kind in ('EMPLOYEE','EXTERNAL'));

alter table public.project_assignments
  drop constraint if exists project_assignments_date_range_check;

alter table public.project_assignments
  add constraint project_assignments_date_range_check
  check (date_to is null or date_from < date_to);

alter table public.project_assignments
  drop constraint if exists project_assignments_assignee_ref_check;

alter table public.project_assignments
  add constraint project_assignments_assignee_ref_check
  check (
    (assignee_kind = 'EMPLOYEE' and employee_id is not null and external_resource_id is null)
    or
    (assignee_kind = 'EXTERNAL' and external_resource_id is not null and employee_id is null)
  );

create index if not exists project_assignments_tenant_project_date_idx
  on public.project_assignments (tenant_id, project_id, date_from);

create index if not exists project_assignments_tenant_employee_date_idx
  on public.project_assignments (tenant_id, employee_id, date_from)
  where employee_id is not null;

create index if not exists project_assignments_tenant_external_date_idx
  on public.project_assignments (tenant_id, external_resource_id, date_from)
  where external_resource_id is not null;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'set_project_assignments_updated_at'
  ) then
    create trigger set_project_assignments_updated_at
    before update on public.project_assignments
    for each row execute function set_updated_at();
  end if;
end$$;

alter table public.project_assignments enable row level security;

drop policy if exists "project_assignments: all own" on public.project_assignments;
create policy "project_assignments: all own"
  on public.project_assignments
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

commit;
