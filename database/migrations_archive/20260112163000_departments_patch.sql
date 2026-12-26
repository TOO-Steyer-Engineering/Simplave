-- -------------------------------------------------------------------
-- Patch: bring departments to expected schema (in case it existed earlier)
-- -------------------------------------------------------------------

-- Add missing columns safely
alter table public.departments
  add column if not exists tenant_id uuid,
  add column if not exists location_id uuid,
  add column if not exists name text,
  add column if not exists code text null,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Ensure foreign keys (safe via DO blocks so it doesn't error if already present)
do $$
begin
  -- tenant_id FK
  if not exists (
    select 1
    from pg_constraint
    where conname = 'departments_tenant_id_fkey'
  ) then
    alter table public.departments
      add constraint departments_tenant_id_fkey
      foreign key (tenant_id) references public.tenants(id)
      on delete cascade;
  end if;

  -- location_id FK
  if not exists (
    select 1
    from pg_constraint
    where conname = 'departments_location_id_fkey'
  ) then
    alter table public.departments
      add constraint departments_location_id_fkey
      foreign key (location_id) references public.locations(id)
      on delete cascade;
  end if;
end $$;

-- Indexes (now location_id exists)
create index if not exists departments_tenant_id_idx on public.departments(tenant_id);
create index if not exists departments_location_id_idx on public.departments(location_id);

-- Trigger for updated_at (function public.set_updated_at exists from locations migration)
drop trigger if exists set_departments_updated_at on public.departments;
create trigger set_departments_updated_at
before update on public.departments
for each row execute function public.set_updated_at();

-- Privileges + RLS
grant select, insert, update, delete on table public.departments to authenticated;

alter table public.departments enable row level security;

drop policy if exists "departments_select_own_tenant" on public.departments;
create policy "departments_select_own_tenant"
on public.departments
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = departments.tenant_id
  )
);

drop policy if exists "departments_insert_own_tenant" on public.departments;
create policy "departments_insert_own_tenant"
on public.departments
for insert
to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = departments.tenant_id
  )
  and exists (
    select 1
    from public.locations l
    where l.id = departments.location_id
      and l.tenant_id = departments.tenant_id
  )
);

drop policy if exists "departments_update_own_tenant" on public.departments;
create policy "departments_update_own_tenant"
on public.departments
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = departments.tenant_id
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = departments.tenant_id
  )
  and exists (
    select 1
    from public.locations l
    where l.id = departments.location_id
      and l.tenant_id = departments.tenant_id
  )
);

drop policy if exists "departments_delete_own_tenant" on public.departments;
create policy "departments_delete_own_tenant"
on public.departments
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = departments.tenant_id
  )
);
