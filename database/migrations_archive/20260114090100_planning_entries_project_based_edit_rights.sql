-- Phase 5 / Step 2.4.4
-- Projektbasierte Edit-Rechte für planning_entries via RLS
-- Enthält zusätzlich: project_members Tabelle (falls sie fehlt)

begin;

-- ============================================================================
-- 0) Helper: aktuelle Employee-ID des eingeloggten Users (tenant-scoped)
-- ============================================================================
create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select e.id
  from public.employees e
  where e.tenant_id = public.current_tenant_id()
    and e.user_id = auth.uid()
  order by e.created_at asc
  limit 1
$$;

grant execute on function public.current_employee_id() to authenticated;

-- ============================================================================
-- 1) Helper: Rollencheck (tenant-scoped) - robust (roles.* kann code/slug/name heißen)
-- ============================================================================
create or replace function public.has_tenant_role(role_codes text[])
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  role_col text;
  sql text;
  result boolean;
begin
  select a.attname
    into role_col
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'roles'
    and a.attnum > 0
    and not a.attisdropped
    and a.attname in ('code','role_code','slug','name')
  order by case a.attname
    when 'code' then 1
    when 'role_code' then 2
    when 'slug' then 3
    when 'name' then 4
    else 99
  end
  limit 1;

  if role_col is null then
    raise exception 'public.roles has none of the expected columns (code, role_code, slug, name)';
  end if;

  sql := format($f$
    select exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.tenant_id = public.current_tenant_id()
        and ur.user_id = auth.uid()
        and r.%I = any($1)
    )
  $f$, role_col);

  execute sql using role_codes into result;
  return result;
end
$$;

grant execute on function public.has_tenant_role(text[]) to authenticated;

-- ============================================================================
-- 2) project_members (falls nicht vorhanden)
-- ============================================================================
create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  project_id uuid not null,
  employee_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ux_project_members_tenant_project_employee
on public.project_members (tenant_id, project_id, employee_id);

create index if not exists ix_project_members_tenant_project
on public.project_members (tenant_id, project_id);

create index if not exists ix_project_members_tenant_employee
on public.project_members (tenant_id, employee_id);

-- FKs (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'project_members_tenant_id_fkey'
  ) then
    alter table public.project_members
      add constraint project_members_tenant_id_fkey
      foreign key (tenant_id) references public.tenants(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'project_members_project_id_fkey'
  ) then
    alter table public.project_members
      add constraint project_members_project_id_fkey
      foreign key (project_id) references public.projects(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'project_members_employee_id_fkey'
  ) then
    alter table public.project_members
      add constraint project_members_employee_id_fkey
      foreign key (employee_id) references public.employees(id) on delete cascade;
  end if;
end
$$;

-- updated_at Trigger (setzt public.set_updated_at_generic() voraus)
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'set_updated_at_project_members'
  ) then
    create trigger set_updated_at_project_members
    before update on public.project_members
    for each row execute function public.set_updated_at_generic();
  end if;
end
$$;

-- ============================================================================
-- 3) RLS: project_members
-- ============================================================================
alter table public.project_members enable row level security;

drop policy if exists project_members_select on public.project_members;
drop policy if exists project_members_write on public.project_members;

-- SELECT:
-- - admin/office/hr/project_lead/site_manager: tenantweit
-- - employee: nur eigene Memberships
create policy project_members_select
on public.project_members
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office','hr','project_lead','site_manager'])
    or (
      public.has_tenant_role(array['employee'])
      and employee_id = public.current_employee_id()
    )
  )
);

-- WRITE: nur admin/office (später optional erweitern)
create policy project_members_write
on public.project_members
for all
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and public.has_tenant_role(array['admin','office'])
)
with check (
  tenant_id = public.current_tenant_id()
  and public.has_tenant_role(array['admin','office'])
);

-- ============================================================================
-- 4) Helper: Ist aktueller User Mitglied eines Projekts?
-- ============================================================================
create or replace function public.is_current_user_project_member(project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.employees e on e.id = pm.employee_id
    where pm.tenant_id = public.current_tenant_id()
      and pm.project_id = project_id
      and e.tenant_id = public.current_tenant_id()
      and e.user_id = auth.uid()
  )
$$;

grant execute on function public.is_current_user_project_member(uuid) to authenticated;

-- ============================================================================
-- 5) Helper: Ist type_id ein Projekt-Typ? (planning_types.is_project)
-- ============================================================================
create or replace function public.is_project_planning_type(type_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(pt.is_project, false)
  from public.planning_types pt
  where pt.tenant_id = public.current_tenant_id()
    and pt.id = type_id
$$;

grant execute on function public.is_project_planning_type(uuid) to authenticated;

-- ============================================================================
-- 6) RLS Policies: planning_entries
-- ============================================================================
alter table public.planning_entries enable row level security;

drop policy if exists planning_entries_select on public.planning_entries;
drop policy if exists planning_entries_insert on public.planning_entries;
drop policy if exists planning_entries_update on public.planning_entries;
drop policy if exists planning_entries_delete on public.planning_entries;

create policy planning_entries_select
on public.planning_entries
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office','hr','project_lead','site_manager'])
    or (
      public.has_tenant_role(array['employee'])
      and employee_id = public.current_employee_id()
    )
  )
);

create policy planning_entries_insert
on public.planning_entries
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);

create policy planning_entries_update
on public.planning_entries
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
)
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);

create policy planning_entries_delete
on public.planning_entries
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);

commit;
