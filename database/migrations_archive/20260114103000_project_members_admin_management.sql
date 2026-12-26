begin;

-- Ensure RLS enabled (safe if already enabled)
alter table if exists public.project_members enable row level security;

-- SELECT: all authenticated in tenant can read (needed for calendar filtering & admin UI)
drop policy if exists project_members_select on public.project_members;

create policy project_members_select
on public.project_members
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
);

-- WRITE: only admin/office can manage membership
drop policy if exists project_members_write on public.project_members;

create policy project_members_write
on public.project_members
as permissive
for all
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and public.has_tenant_role(array['admin','office'])
)
with check (
  tenant_id = public.current_tenant_id()
  and public.has_tenant_role(array['admin','office'])
);

commit;
