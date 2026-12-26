-- Baustellen-Dokumentation: Bereiche, Kategorien, Firmen, Maßnahmen, Übergaben, Berichte.
-- File: 20261008160000_project_site_documentation.sql

begin;

alter table public.project_site_log_entries
  add column if not exists area_id uuid,
  add column if not exists company_id uuid,
  add column if not exists category_id uuid,
  add column if not exists priority text not null default 'normal';

alter table public.project_site_log_entries
  drop constraint if exists project_site_log_entries_priority_check;
alter table public.project_site_log_entries
  add constraint project_site_log_entries_priority_check
  check (priority in ('low', 'normal', 'high'));

create table if not exists public.project_site_areas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.project_site_log_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.project_site_companies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  customer_id uuid references public.finance_customers(id) on delete set null,
  company_name text not null,
  role text not null default 'other',
  created_at timestamptz not null default now()
);

create table if not exists public.project_site_measures (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  site_log_entry_id uuid references public.project_site_log_entries(id) on delete set null,
  title text not null,
  status text not null default 'open',
  priority text not null default 'normal',
  assignee_name text,
  due_on date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_site_handovers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  log_date date not null,
  body text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (project_id, log_date)
);

create table if not exists public.project_site_reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  log_date date not null,
  status text not null default 'draft',
  body text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (project_id, log_date)
);

alter table public.project_site_measures
  drop constraint if exists project_site_measures_status_check;
alter table public.project_site_measures
  add constraint project_site_measures_status_check
  check (status in ('open', 'in_progress', 'blocked', 'done'));

alter table public.project_site_measures
  drop constraint if exists project_site_measures_priority_check;
alter table public.project_site_measures
  add constraint project_site_measures_priority_check
  check (priority in ('low', 'normal', 'high'));

alter table public.project_site_reports
  drop constraint if exists project_site_reports_status_check;
alter table public.project_site_reports
  add constraint project_site_reports_status_check
  check (status in ('draft', 'final'));

create index if not exists idx_project_site_areas_project on public.project_site_areas(project_id, sort_order);
create index if not exists idx_project_site_categories_project on public.project_site_log_categories(project_id, sort_order);
create index if not exists idx_project_site_companies_project on public.project_site_companies(project_id);
create index if not exists idx_project_site_measures_project on public.project_site_measures(project_id, created_at desc);
create index if not exists idx_project_site_handovers_project on public.project_site_handovers(project_id, log_date desc);
create index if not exists idx_project_site_reports_project on public.project_site_reports(project_id, log_date desc);

alter table public.project_site_log_entries
  drop constraint if exists project_site_log_entries_area_id_fkey;
alter table public.project_site_log_entries
  add constraint project_site_log_entries_area_id_fkey
  foreign key (area_id) references public.project_site_areas(id) on delete set null;

alter table public.project_site_log_entries
  drop constraint if exists project_site_log_entries_company_id_fkey;
alter table public.project_site_log_entries
  add constraint project_site_log_entries_company_id_fkey
  foreign key (company_id) references public.project_site_companies(id) on delete set null;

alter table public.project_site_log_entries
  drop constraint if exists project_site_log_entries_category_id_fkey;
alter table public.project_site_log_entries
  add constraint project_site_log_entries_category_id_fkey
  foreign key (category_id) references public.project_site_log_categories(id) on delete set null;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'project_site_areas',
    'project_site_log_categories',
    'project_site_companies',
    'project_site_measures',
    'project_site_handovers',
    'project_site_reports'
  ]
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists %I_select on public.%I', tbl, tbl);
    execute format(
      'create policy %I_select on public.%I for select to authenticated using (tenant_id = public.current_tenant_id() and public.can_access_project_capability(project_id, ''sitelog.read''))',
      tbl, tbl
    );
    execute format('drop policy if exists %I_write on public.%I', tbl, tbl);
    execute format(
      'create policy %I_write on public.%I for all to authenticated using (tenant_id = public.current_tenant_id() and public.can_access_project_capability(project_id, ''sitelog.write'')) with check (tenant_id = public.current_tenant_id() and public.can_access_project_capability(project_id, ''sitelog.write''))',
      tbl, tbl
    );
  end loop;
end $$;

commit;
