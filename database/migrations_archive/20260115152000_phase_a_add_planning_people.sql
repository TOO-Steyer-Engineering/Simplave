create table if not exists public.planning_people (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,

  kind text not null,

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
declare
  kind_data_type text;
  kind_udt_schema text;
  kind_udt_name text;
  kind_check_sql text;
  consistency_sql text;
begin
  if to_regclass('public.planning_people') is null then
    return;
  end if;

  select c.data_type, c.udt_schema, c.udt_name
    into kind_data_type, kind_udt_schema, kind_udt_name
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'planning_people'
    and c.column_name = 'kind';

  if kind_data_type = 'USER-DEFINED' then
    kind_check_sql := 'alter table public.planning_people add constraint planning_people_kind_check check (kind in (''EMPLOYEE'',''EXTERNAL''))';
    consistency_sql := 'alter table public.planning_people add constraint planning_people_kind_consistency check ((kind = ''EMPLOYEE'' and employee_id is not null and external_label is null) or (kind = ''EXTERNAL'' and employee_id is null and external_label is not null))';
  else
    kind_check_sql := 'alter table public.planning_people add constraint planning_people_kind_check check (kind in (''EMPLOYEE'',''EXTERNAL''))';
    consistency_sql := 'alter table public.planning_people add constraint planning_people_kind_consistency check ((kind = ''EMPLOYEE'' and employee_id is not null and external_label is null) or (kind = ''EXTERNAL'' and employee_id is null and external_label is not null))';
  end if;

  if not exists (select 1 from pg_constraint where conname = 'planning_people_kind_check') then
    execute kind_check_sql;
  end if;

  if to_regclass('public.employees') is not null then
    if not exists (select 1 from pg_constraint where conname = 'planning_people_employee_fk') then
      alter table public.planning_people
        add constraint planning_people_employee_fk
        foreign key (employee_id) references public.employees(id) on delete restrict;
    end if;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'planning_people_kind_consistency') then
    execute consistency_sql;
  end if;
end
$$;

create index if not exists planning_people_tenant_active_sort_idx
  on public.planning_people (tenant_id, is_active, sort_order, display_name);

create unique index if not exists planning_people_tenant_employee_uq
  on public.planning_people (tenant_id, employee_id)
  where employee_id is not null;

do $$
begin
  if to_regprocedure('public.set_updated_at()') is not null then
    execute 'drop trigger if exists set_updated_at_planning_people on public.planning_people';
    execute 'create trigger set_updated_at_planning_people before update on public.planning_people for each row execute function public.set_updated_at()';
  end if;
end
$$;

grant select, insert, update, delete on public.planning_people to authenticated;

do $$
begin
  if to_regprocedure('public.current_tenant_id()') is null then
    return;
  end if;

  execute 'drop policy if exists planning_people_select on public.planning_people';
  execute 'create policy planning_people_select on public.planning_people for select to authenticated using (tenant_id = public.current_tenant_id())';

  execute 'drop policy if exists planning_people_write on public.planning_people';
  execute 'create policy planning_people_write on public.planning_people for all to authenticated using (tenant_id = public.current_tenant_id()) with check (tenant_id = public.current_tenant_id())';
end
$$;
