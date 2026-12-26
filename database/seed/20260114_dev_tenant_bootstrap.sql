-- ============================================================
-- DEV Bootstrap: ensure at least one tenant exists
-- Idempotent
-- ============================================================

do $$
declare
  v_tenant_id uuid;
begin
  select t.id into v_tenant_id
  from public.tenants t
  limit 1;

  if v_tenant_id is null then
    insert into public.tenants (name)
    values ('Easy ERP Dev Tenant')
    returning id into v_tenant_id;
  end if;
end $$;
