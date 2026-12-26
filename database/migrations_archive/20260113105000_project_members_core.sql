create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,

  project_id uuid not null,
  employee_id uuid not null,

  created_by uuid null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if to_regclass('public.projects') is not null then
    if not exists (select 1 from pg_constraint where conname = 'project_members_project_fk') then
      alter table public.project_members
        add constraint project_members_project_fk
        foreign key (project_id) references public.projects(id) on delete cascade;
    end if;
  end if;

  if to_regclass('public.employees') is not null then
    if not exists (select 1 from pg_constraint where conname = 'project_members_employee_fk') then
      alter table public.project_members
        add constraint project_members_employee_fk
        foreign key (employee_id) references public.employees(id) on delete cascade;
    end if;
  end if;
end
$$;

create unique index if not exists project_members_tenant_project_employee_uq
  on public.project_members (tenant_id, project_id, employee_id);

create index if not exists project_members_tenant_project_idx
  on public.project_members (tenant_id, project_id);

create index if not exists project_members_tenant_employee_idx
  on public.project_members (tenant_id, employee_id);

alter table public.project_members
  enable row level security;

drop trigger if exists set_updated_at_project_members on public.project_members;
create trigger set_updated_at_project_members
before update on public.project_members
for each row
execute function public.set_updated_at();

grant select, insert, update, delete on public.project_members to authenticated;

drop policy if exists project_members_select on public.project_members;
create policy project_members_select
on public.project_members
for select
to authenticated
using (tenant_id = public.current_tenant_id());

drop policy if exists project_members_write on public.project_members;
create policy project_members_write
on public.project_members
for all
to authenticated
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());
