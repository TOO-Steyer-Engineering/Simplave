-- ============================================================
-- Bootstrap: create one DEV tenant + default roles (idempotent)
-- Works even if tenants has different column sets (detects cols)
-- ============================================================

do $$
declare
  v_tenant_id uuid;
  has_code boolean;
  has_name boolean;
  has_label boolean;
  sql_insert text;
begin
  -- 1) if a tenant exists, reuse the oldest
  select id into v_tenant_id
  from public.tenants
  order by created_at asc nulls last
  limit 1;

  if v_tenant_id is null then
    -- detect columns on public.tenants
    select exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='tenants' and column_name='code'
    ) into has_code;

    select exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='tenants' and column_name='name'
    ) into has_name;

    select exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='tenants' and column_name='label'
    ) into has_label;

    -- build insert dynamically with the columns that exist
    sql_insert := 'insert into public.tenants (';

    if has_code then
      sql_insert := sql_insert || 'code,';
    end if;

    if has_name then
      sql_insert := sql_insert || 'name,';
    end if;

    if has_label then
      sql_insert := sql_insert || 'label,';
    end if;

    -- remove trailing comma
    sql_insert := regexp_replace(sql_insert, ',$', '');
    sql_insert := sql_insert || ') values (';

    if has_code then
      sql_insert := sql_insert || quote_literal('DEV') || ',';
    end if;

    if has_name then
      sql_insert := sql_insert || quote_literal('DEV Tenant') || ',';
    end if;

    if has_label then
      sql_insert := sql_insert || quote_literal('DEV Tenant') || ',';
    end if;

    sql_insert := regexp_replace(sql_insert, ',$', '');
    sql_insert := sql_insert || ') returning id';

    execute sql_insert into v_tenant_id;
  end if;

  -- 2) roles for that tenant (your roles schema: tenant_id + name + is_system)
  insert into public.roles (tenant_id, name, is_system)
  select v_tenant_id, r.name, true
  from (values
    ('admin'),
    ('hr'),
    ('employee'),
    ('office'),
    ('project_lead'),
    ('site_manager')
  ) as r(name)
  where not exists (
    select 1 from public.roles rr
    where rr.tenant_id = v_tenant_id and rr.name = r.name
  );

  raise notice 'BOOTSTRAP tenant_id=%', v_tenant_id;
end $$;
