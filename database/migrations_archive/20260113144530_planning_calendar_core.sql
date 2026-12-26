-- Phase 5 Step 1: Planning / Calendar core schema (idempotent)

-- 1) Ensure roles exist (roles.name is used in your schema)
insert into public.roles (tenant_id, name, is_system)
select t.id, r.name, true
from public.tenants t
cross join (
  values
    ('office'),          -- Buchhaltung/Sekretariat (planen)
    ('project_lead'),    -- Projektleiter (projektbezogen planen)
    ('site_manager')     -- Bauleiter (projektbezogen planen)
) as r(name)
where not exists (
  select 1
  from public.roles rr
  where rr.tenant_id = t.id
    and rr.name = r.name
);

-- 2) Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  code text null,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_tenant on public.projects (tenant_id);
create unique index if not exists uq_projects_tenant_code
  on public.projects (tenant_id, code)
  where code is not null;

-- 3) Project members (which employees belong to which project, and with what project-role)
create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  project_id uuid not null references public.projects(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  member_role text not null default 'worker', -- worker | project_lead | site_manager
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_members_tenant on public.project_members (tenant_id);
create index if not exists idx_project_members_project on public.project_members (project_id);
create index if not exists idx_project_members_employee on public.project_members (employee_id);
create unique index if not exists uq_project_members_unique
  on public.project_members (tenant_id, project_id, employee_id);

-- 4) Planning types (Urlaub/Krank/Gleitzeit/Projekt/…)
create table if not exists public.planning_types (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  code text not null,          -- e.g. 'project', 'vacation', 'sick', 'flex', 'training'
  label text not null,         -- shown in UI
  is_project boolean not null default false, -- project assignment vs absence/status
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_planning_types_tenant on public.planning_types (tenant_id);
create unique index if not exists uq_planning_types_tenant_code
  on public.planning_types (tenant_id, code);

-- 5) Planning entries (the “cells”)
create table if not exists public.planning_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  work_date date not null,
  employee_id uuid not null references public.employees(id) on delete cascade,

  type_id uuid not null references public.planning_types(id),
  project_id uuid null references public.projects(id) on delete set null,

  note text null,

  created_by uuid null, -- auth.users.id
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- for a given day/employee we allow only one entry (like a single cell)
  constraint uq_planning_entries_day_employee unique (tenant_id, work_date, employee_id)
);

create index if not exists idx_planning_entries_tenant on public.planning_entries (tenant_id);
create index if not exists idx_planning_entries_employee_date on public.planning_entries (employee_id, work_date);
create index if not exists idx_planning_entries_project_date on public.planning_entries (project_id, work_date);

-- 6) updated_at triggers (idempotent trigger creation pattern)
create or replace function public.set_updated_at_generic()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'set_updated_at_projects'
  ) then
    create trigger set_updated_at_projects
    before update on public.projects
    for each row execute function public.set_updated_at_generic();
  end if;

  if not exists (
    select 1 from pg_trigger where tgname = 'set_updated_at_project_members'
  ) then
    create trigger set_updated_at_project_members
    before update on public.project_members
    for each row execute function public.set_updated_at_generic();
  end if;

  if not exists (
    select 1 from pg_trigger where tgname = 'set_updated_at_planning_types'
  ) then
    create trigger set_updated_at_planning_types
    before update on public.planning_types
    for each row execute function public.set_updated_at_generic();
  end if;

  if not exists (
    select 1 from pg_trigger where tgname = 'set_updated_at_planning_entries'
  ) then
    create trigger set_updated_at_planning_entries
    before update on public.planning_entries
    for each row execute function public.set_updated_at_generic();
  end if;
end$$;

-- 7) RLS
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.planning_types enable row level security;
alter table public.planning_entries enable row level security;

-- Helper: is role present for current user (uses roles.name in your schema)
create or replace function public.has_role(role_name text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and r.name = role_name
  );
$$;

-- Helper: can manage a project (project_lead/site_manager/admin/office)
create or replace function public.can_manage_project(p_project_id uuid)
returns boolean
language sql
stable
as $$
  select
    public.has_role('admin')
    or public.has_role('office')
    or exists (
      select 1
      from public.project_members pm
      join public.employees e on e.id = pm.employee_id
      where pm.project_id = p_project_id
        and pm.member_role in ('project_lead','site_manager')
        -- mapping: assumes employees table links to profiles/user via email or user_id is not available.
        -- If you have employees.user_id, we will harden this in Step 2.
        and e.email is not null
        and e.email = (select email from auth.users where id = auth.uid())
    );
$$;

-- POLICIES (drop + create idempotent)
drop policy if exists projects_select on public.projects;
drop policy if exists projects_modify on public.projects;

create policy projects_select on public.projects
for select
using (tenant_id = public.current_tenant_id());

create policy projects_modify on public.projects
for all
using (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
);

drop policy if exists project_members_select on public.project_members;
drop policy if exists project_members_modify on public.project_members;

create policy project_members_select on public.project_members
for select
using (tenant_id = public.current_tenant_id());

create policy project_members_modify on public.project_members
for all
using (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
);

drop policy if exists planning_types_select on public.planning_types;
drop policy if exists planning_types_modify on public.planning_types;

create policy planning_types_select on public.planning_types
for select
using (tenant_id = public.current_tenant_id());

create policy planning_types_modify on public.planning_types
for all
using (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.has_role('admin') or public.has_role('office'))
);

drop policy if exists planning_entries_select on public.planning_entries;
drop policy if exists planning_entries_insert on public.planning_entries;
drop policy if exists planning_entries_update on public.planning_entries;
drop policy if exists planning_entries_delete on public.planning_entries;

-- Select:
-- - admin/office: all tenant
-- - everyone else: can see entries of their projects (via project_members) OR (later: own employee row)
create policy planning_entries_select on public.planning_entries
for select
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_role('admin')
    or public.has_role('office')
    or (
      project_id is not null
      and public.can_manage_project(project_id)
    )
  )
);

-- Insert/Update/Delete:
-- - admin/office: all tenant
-- - project_lead/site_manager: only for entries that are project entries AND in their project
create policy planning_entries_insert on public.planning_entries
for insert
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_role('admin')
    or public.has_role('office')
    or (
      project_id is not null
      and public.can_manage_project(project_id)
    )
  )
);

create policy planning_entries_update on public.planning_entries
for update
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_role('admin')
    or public.has_role('office')
    or (
      project_id is not null
      and public.can_manage_project(project_id)
    )
  )
)
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_role('admin')
    or public.has_role('office')
    or (
      project_id is not null
      and public.can_manage_project(project_id)
    )
  )
);

create policy planning_entries_delete on public.planning_entries
for delete
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_role('admin')
    or public.has_role('office')
    or (
      project_id is not null
      and public.can_manage_project(project_id)
    )
  )
);
