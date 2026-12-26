-- core.company_branding: allow core write for basic fields (colors/display_name)
-- Note: plus-only assets (logo/letterhead) are gated via UI + storage/core.files policies.

alter table core.company_branding enable row level security;

-- tenant_id default (so inserts work without passing tenant_id explicitly)
alter table core.company_branding alter column tenant_id set default public.current_tenant_id();

-- allow authenticated users in same tenant to write

drop policy if exists company_branding_insert_own_tenant on core.company_branding;
drop policy if exists company_branding_update_own_tenant on core.company_branding;
drop policy if exists company_branding_delete_own_tenant on core.company_branding;

create policy company_branding_insert_own_tenant
on core.company_branding
for insert
to authenticated
with check (tenant_id = public.current_tenant_id());

create policy company_branding_update_own_tenant
on core.company_branding
for update
to authenticated
using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy company_branding_delete_own_tenant
on core.company_branding
for delete
to authenticated
using (tenant_id = public.current_tenant_id());
