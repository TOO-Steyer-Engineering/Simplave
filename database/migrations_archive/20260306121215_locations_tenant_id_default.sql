-- public.locations: default tenant_id so inserts work without explicit tenant_id (app/seed/psql)

alter table public.locations
  alter column tenant_id set default public.current_tenant_id();
