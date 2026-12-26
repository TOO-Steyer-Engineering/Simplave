-- n8n automation: least-privilege role + curated read surface.
--
-- Security model (ISO/IEC 27001 A.8.3 Zugriffsbeschränkung):
--   * n8n persists its own tables (workflows, executions, credentials) in a
--     dedicated `n8n` schema that n8n creates and fully owns at first start.
--   * n8n connects as the dedicated login role `n8n_automation` -- NEVER as
--     `postgres`/`service_role`. The role gets NO blanket access to app data.
--   * The role only gets CREATE on the database (to create + own its own `n8n`
--     schema). This grants NO access to existing ERP schemas (auth.*, storage.*,
--     finance/hr tables): those require explicit grants that we never give.
--   * Read access to ERP data is granted explicitly, only via curated views in
--     the `automation` schema.
--
-- The role's PASSWORD is assigned at runtime by the EasyERP n8n start action
-- (ALTER ROLE ... LOGIN PASSWORD ...). Keeping the secret out of the migration
-- means it never lands in version control. Until then the role stays NOLOGIN.
--
-- The whole migration is defensive: on managed/hosted Postgres where role or
-- schema creation may be restricted it degrades to a no-op instead of failing
-- the migration run.

DO $$
BEGIN
  -- 1. Least-privilege login role (NOLOGIN until the app assigns a password).
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'n8n_automation') THEN
    CREATE ROLE n8n_automation NOLOGIN;
  END IF;

  -- 2. Allow n8n to create + own its dedicated `n8n` schema on first start.
  --    n8n runs `CREATE SCHEMA IF NOT EXISTS "n8n"` at boot and then creates all
  --    its tables there; for that it needs CONNECT + CREATE on the database. We
  --    deliberately let n8n own the schema (instead of an ALTER SCHEMA OWNER
  --    transfer) because on supabase/postgres the bootstrap `postgres` role is
  --    neither a superuser nor a member of n8n_automation. CREATE on the database
  --    only permits NEW schemas -- it grants no access to existing ERP schemas.
  EXECUTE format(
    'GRANT CONNECT, CREATE ON DATABASE %I TO n8n_automation',
    current_database()
  );

  -- 3. Curated read-only surface for automations. n8n may read these views but
  --    nothing else in the database.
  CREATE SCHEMA IF NOT EXISTS automation;
  EXECUTE 'GRANT USAGE ON SCHEMA automation TO n8n_automation';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA automation GRANT SELECT ON TABLES TO n8n_automation';
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'n8n_automation setup skipped: insufficient privilege (managed Postgres).';
  WHEN OTHERS THEN
    RAISE NOTICE 'n8n_automation setup skipped: %', SQLERRM;
END
$$;

-- 5. Example curated view: overdue invoices for dunning automations. Created
--    only if the underlying finance table exists, so this migration also runs
--    cleanly on installations without the finance module.
DO $$
BEGIN
  IF to_regclass('finance.invoices') IS NOT NULL THEN
    EXECUTE $view$
      CREATE OR REPLACE VIEW automation.overdue_invoices AS
      SELECT
        i.id,
        i.tenant_id,
        i.invoice_number,
        i.customer_id,
        i.status,
        i.invoice_date,
        i.due_date,
        i.currency_code,
        i.total_gross_minor,
        (CURRENT_DATE - i.due_date) AS days_overdue
      FROM finance.invoices i
      WHERE i.due_date IS NOT NULL
        AND i.due_date < CURRENT_DATE
        AND i.status IN ('sent', 'partial')
    $view$;

    EXECUTE 'GRANT SELECT ON automation.overdue_invoices TO n8n_automation';
    EXECUTE $c$ COMMENT ON VIEW automation.overdue_invoices IS
      'Curated read-only view for n8n dunning automations. Exposes only non-sensitive overdue-invoice fields to the n8n_automation role.' $c$;
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'automation.overdue_invoices skipped: insufficient privilege.';
  WHEN OTHERS THEN
    RAISE NOTICE 'automation.overdue_invoices skipped: %', SQLERRM;
END
$$;
