-- Allow authenticated users to read ONLY their tenant row.

-- (1) Ensure SELECT privilege exists
grant select on table public.tenants to authenticated;

-- (2) Ensure RLS is enabled (if not already)
alter table public.tenants enable row level security;

-- (3) Drop old policy if it exists (safe to run repeatedly)
drop policy if exists "tenants_select_own" on public.tenants;

-- (4) Create policy: user can select tenants where they have a profile pointing to that tenant
create policy "tenants_select_own"
on public.tenants
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = tenants.id
  )
);
