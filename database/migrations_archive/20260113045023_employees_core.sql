-- Phase 3 / Step 1: employees (core) - fully idempotent

-- 1) Base table (minimal) so existing tables don't block us
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Ensure all columns exist even if table pre-existed
alter table public.employees
  add column if not exists code text,
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists email text,
  add column if not exists location_id uuid,
  add column if not exists department_id uuid,
  add column if not exists is_active boolean not null default true;

-- 3) Ensure NOT NULL for names (safe-ish in dev; might fail if existing rows have nulls)
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='employees' and column_name='first_name'
      and is_nullable='YES'
  ) then
    alter table public.employees alter column first_name set not null;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='employees' and column_name='last_name'
      and is_nullable='YES'
  ) then
    alter table public.employees alter column last_name set not null;
  end if;
end $$;

-- 4) Add FKs if missing (checks by constraint name)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'employees_location_id_fkey'
  ) then
    alter table public.employees
      add constraint employees_location_id_fkey
      foreign key (location_id) references public.locations(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'employees_department_id_fkey'
  ) then
    alter table public.employees
      add constraint employees_department_id_fkey
      foreign key (department_id) references public.departments(id) on delete set null;
  end if;
end $$;

-- 5) updated_at trigger (assumes public.set_updated_at() exists)
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'set_updated_at_employees') then
    create trigger set_updated_at_employees
    before update on public.employees
    for each row
    execute function public.set_updated_at();
  end if;
end $$;

-- 6) Unique indexes per tenant (only when value present)
create unique index if not exists employees_tenant_code_unique
on public.employees (tenant_id, code)
where code is not null;

create unique index if not exists employees_tenant_email_unique
on public.employees (tenant_id, email)
where email is not null;

-- 7) Helper: current_tenant_id() (required by policies)
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
as $$
  select tenant_id
  from public.profiles
  where id = auth.uid()
  limit 1
$$;

grant execute on function public.current_tenant_id() to authenticated;

-- 8) Helper: has_role(role_name) (required by policies)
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
      and ur.tenant_id = public.current_tenant_id()
      and r.name = role_name
  );
$$;

grant execute on function public.has_role(text) to authenticated;

-- 9) RLS + Policies (no "IF NOT EXISTS" on create policy in Postgres)
alter table public.employees enable row level security;

drop policy if exists employees_select_tenant on public.employees;
drop policy if exists employees_insert_admin on public.employees;
drop policy if exists employees_update_admin on public.employees;
drop policy if exists employees_delete_admin on public.employees;

-- RLS: tenant members can read
create policy employees_select_tenant
on public.employees
for select
to authenticated
using (tenant_id = public.current_tenant_id());

-- RLS: for now ONLY admin can write (hr comes next step)
create policy employees_insert_admin
on public.employees
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and public.has_role('admin')
);

create policy employees_update_admin
on public.employees
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and public.has_role('admin')
)
with check (
  tenant_id = public.current_tenant_id()
  and public.has_role('admin')
);

create policy employees_delete_admin
on public.employees
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and public.has_role('admin')
);
