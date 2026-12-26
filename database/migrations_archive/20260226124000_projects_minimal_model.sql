-- Projects: Minimaldatenmodell für Reports (Status/Milestones)
-- File: 20260226124000_projects_minimal_model.sql

begin;

-- Add columns to existing projects table
alter table if exists public.projects
  add column if not exists description text,
  add column if not exists status text not null default 'active';

create index if not exists projects_tenant_status_idx
  on public.projects (tenant_id, status);

create table if not exists public.project_status_updates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  status text not null,
  note text,
  reported_at date not null default (now()::date),
  created_at timestamptz not null default now(),
  created_by uuid
);

create index if not exists project_status_updates_project_reported_at_idx
  on public.project_status_updates (project_id, reported_at desc);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_milestones_project_due_idx
  on public.project_milestones (project_id, due_date);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at_project_milestones on public.project_milestones;
create trigger set_updated_at_project_milestones
before update on public.project_milestones
for each row execute function public.set_updated_at();

alter table public.project_status_updates enable row level security;
alter table public.project_milestones enable row level security;

drop policy if exists project_status_updates_rw on public.project_status_updates;
create policy project_status_updates_rw
  on public.project_status_updates
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

drop policy if exists project_milestones_rw on public.project_milestones;
create policy project_milestones_rw
  on public.project_milestones
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

commit;
