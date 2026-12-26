-- ============================================================
-- Projects: system defaults (Intern + Standardkategorien) je Tenant
-- Vorbild: 20260626210000_cost_centers_system_defaults.sql
-- ============================================================

alter table public.projects
  add column if not exists is_system boolean not null default false;

alter table public.projects
  add column if not exists is_default boolean not null default false;

-- Genau ein Default-Projekt pro Tenant.
create unique index if not exists uq_projects_tenant_default
  on public.projects (tenant_id)
  where is_default = true;

-- Katalog der System-Projekte (Quelle fürs Seeding je Tenant).
create table if not exists public.system_projects (
  code text primary key,
  name_default text not null,
  description_default text,
  sort_order int not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.system_projects enable row level security;

drop policy if exists system_projects_read on public.system_projects;
create policy system_projects_read
on public.system_projects
for select
to authenticated
using (true);

insert into public.system_projects (code, name_default, description_default, sort_order, is_default)
values
  ('INTERN', 'Intern', 'Standardprojekt für interne, nicht kundenbezogene Tätigkeiten (z. B. Büro)', 10, true),
  ('ADMIN', 'Allgemeinverwaltung', 'Interne Verwaltung und allgemeine Aufgaben', 20, false),
  ('SALES', 'Vertrieb', 'Vertrieb und Kundenakquise', 30, false),
  ('PRODUCTION', 'Produktion', 'Produktion und operative Leistungserbringung', 40, false)
on conflict (code) do update set
  name_default = excluded.name_default,
  description_default = excluded.description_default,
  sort_order = excluded.sort_order,
  is_default = excluded.is_default,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- Seeding je Tenant (idempotent über projects.code)
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_projects_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_tenant is null then
    return;
  end if;

  insert into public.projects (
    tenant_id,
    code,
    name,
    is_active,
    is_system,
    is_default
  )
  select
    p_tenant,
    s.code,
    s.name_default,
    true,
    true,
    s.is_default
  from public.system_projects s
  where not exists (
    select 1
    from public.projects pr
    where pr.tenant_id = p_tenant
      and pr.code = s.code
  );
end;
$$;

create or replace function public.seed_default_projects()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    return;
  end if;
  perform public.seed_default_projects_for_tenant(v_tenant);
end;
$$;

-- ---------------------------------------------------------------------------
-- In Bootstrap einklinken: Demo-Projekt-Seeding ruft zusätzlich Defaults auf.
-- ---------------------------------------------------------------------------
create or replace function public.bootstrap_seed_demo_project_for_tenant(p_tenant uuid, p_employee_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_id uuid;
begin
  if p_tenant is null or p_employee_id is null then
    return;
  end if;

  perform public.seed_default_projects_for_tenant(p_tenant);

  select pr.id
    into v_project_id
  from public.projects pr
  where pr.tenant_id = p_tenant
    and pr.code = 'DEV-P1'
  limit 1;

  if v_project_id is null then
    insert into public.projects (tenant_id, code, name, is_active)
    values (p_tenant, 'DEV-P1', 'Demo Projekt DEV-P1', true)
    returning id into v_project_id;
  end if;

  insert into public.project_members (tenant_id, project_id, employee_id, created_by, member_role)
  values (p_tenant, v_project_id, p_employee_id, null, 'worker')
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Backfill für bestehende Tenants.
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select id from public.tenants loop
    perform public.seed_default_projects_for_tenant(r.id);
  end loop;
end
$$;

revoke all on function public.seed_default_projects_for_tenant(uuid) from public;
grant execute on function public.seed_default_projects_for_tenant(uuid) to authenticated;

revoke all on function public.seed_default_projects() from public;
grant execute on function public.seed_default_projects() to authenticated;
