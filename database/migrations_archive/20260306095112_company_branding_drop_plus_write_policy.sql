-- core.company_branding: drop legacy plus-only FOR ALL policy (core writes are tenant-scoped now)

drop policy if exists company_branding_write_manage_only on core.company_branding;
