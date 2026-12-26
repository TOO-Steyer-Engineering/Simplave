-- -------------------------------------------------------------------
-- Locations (Phase 2: Org Structure)
-- -------------------------------------------------------------------

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,

  name text not null,
  code text null,

  address_line1 text null,
  address_line2 text null,
  zip text null,
  city text null,
  country text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists locations_tenant_id_idx on public.locations(tenant_id);

-- Keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_locations_updated_at on public.locations;
create trigger set_locations_updated_at
before update on public.locations
for each row execute function public.set_updated_at();

-- Privileges
grant select, insert, update, delete on table public.locations to authenticated;

-- RLS
alter table public.locations enable row level security;

drop policy if exists "locations_select_own_tenant" on public.locations;
create policy "locations_select_own_tenant"
on public.locations
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = locations.tenant_id
  )
);

drop policy if exists "locations_insert_own_tenant" on public.locations;
create policy "locations_insert_own_tenant"
on public.locations
for insert
to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = locations.tenant_id
  )
);

drop policy if exists "locations_update_own_tenant" on public.locations;
create policy "locations_update_own_tenant"
on public.locations
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = locations.tenant_id
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = locations.tenant_id
  )
);

drop policy if exists "locations_delete_own_tenant" on public.locations;
create policy "locations_delete_own_tenant"
on public.locations
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = locations.tenant_id
  )
);
