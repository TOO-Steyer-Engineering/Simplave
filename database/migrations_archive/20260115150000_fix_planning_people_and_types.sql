do $$
begin
  if not exists (select 1 from pg_type where typname = 'planning_person_kind') then
    create type public.planning_person_kind as enum ('EMPLOYEE','EXTERNAL');
  end if;

  if not exists (select 1 from pg_type where typname = 'planning_entry_type') then
    create type public.planning_entry_type as enum ('PROJECT','ABSENCE');
  end if;
end
$$;

create table if not exists public.planning_people (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,

  kind public.planning_person_kind not null,

  employee_id uuid null,
  external_label text null,

  display_name text not null,
  department_label text null,
  position_label text null,
  company_label text null,

  is_active boolean not null default true,
  sort_order integer null,

  notes text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.planning_people enable row level security;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'planning_people_employee_fk') then
    alter table public.planning_people
      add constraint planning_people_employee_fk
      foreign key (employee_id) references public.employees(id) on delete restrict;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'planning_people_kind_consistency') then
    alter table public.planning_people
      add constraint planning_people_kind_consistency
      check (
        (kind = 'EMPLOYEE' and employee_id is not null and external_label is null)
        or
        (kind = 'EXTERNAL' and employee_id is null and external_label is not null)
      );
  end if;
end
$$;

create index if not exists planning_people_tenant_active_sort_idx
  on public.planning_people (tenant_id, is_active, sort_order, display_name);

create unique index if not exists planning_people_tenant_employee_uq
  on public.planning_people (tenant_id, employee_id)
  where employee_id is not null;

grant usage on type public.planning_person_kind to authenticated;
grant usage on type public.planning_entry_type to authenticated;

grant select, insert, update, delete on public.planning_people to authenticated;

drop policy if exists planning_people_select on public.planning_people;
create policy planning_people_select
on public.planning_people
for select
to authenticated
using (tenant_id = public.current_tenant_id());

drop policy if exists planning_people_write on public.planning_people;
create policy planning_people_write
on public.planning_people
for all
to authenticated
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

do $$
begin
  if to_regclass('public.planning_entries') is not null then
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'planning_entries'
        and column_name = 'entry_type'
    ) then
      alter table public.planning_entries add column entry_type public.planning_entry_type null;
    end if;

    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'planning_entries'
        and column_name = 'person_id'
    ) then
      alter table public.planning_entries add column person_id uuid null;
    end if;
  end if;
end
$$;
