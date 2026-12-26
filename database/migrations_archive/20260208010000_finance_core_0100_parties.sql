-- =====================================================
-- FINANCE CORE 0100: Customers & Vendors (Parties)
-- Schema: finance
-- =====================================================

-- Create finance schema
CREATE SCHEMA IF NOT EXISTS finance;
GRANT USAGE ON SCHEMA finance TO anon, authenticated, service_role;

-- Default privileges for future tables in finance schema
ALTER DEFAULT PRIVILEGES IN SCHEMA finance GRANT SELECT ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA finance GRANT INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 1) Customers
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,

  customer_number text,
  name text NOT NULL,
  legal_name text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'blocked')),

  default_language_code text REFERENCES core.languages(code),
  default_currency_code text REFERENCES core.currencies(code),

  payment_terms text,
  tax_number text,
  vat_id text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_tenant_name
  ON finance.customers(tenant_id, name);

CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_tenant_number
  ON finance.customers(tenant_id, customer_number)
  WHERE customer_number IS NOT NULL;

ALTER TABLE finance.customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customers_tenant_read ON finance.customers;
CREATE POLICY customers_tenant_read ON finance.customers
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS customers_finance_write ON finance.customers;
CREATE POLICY customers_finance_write ON finance.customers
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.customers TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Customer Contacts
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.customer_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES finance.customers(id) ON DELETE CASCADE,

  name text NOT NULL,
  email text,
  phone text,
  role text,
  is_primary boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_contacts_tenant_customer
  ON finance.customer_contacts(tenant_id, customer_id);

ALTER TABLE finance.customer_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_contacts_tenant_read ON finance.customer_contacts;
CREATE POLICY customer_contacts_tenant_read ON finance.customer_contacts
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS customer_contacts_finance_write ON finance.customer_contacts;
CREATE POLICY customer_contacts_finance_write ON finance.customer_contacts
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.customer_contacts TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Vendors
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,

  vendor_number text,
  name text NOT NULL,
  legal_name text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'blocked')),

  default_language_code text REFERENCES core.languages(code),
  default_currency_code text REFERENCES core.currencies(code),

  payment_terms text,
  tax_number text,
  vat_id text,

  bank_iban text,
  bank_bic text,
  bank_account_holder text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vendors_tenant_number
  ON finance.vendors(tenant_id, vendor_number)
  WHERE vendor_number IS NOT NULL;

ALTER TABLE finance.vendors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendors_tenant_read ON finance.vendors;
CREATE POLICY vendors_tenant_read ON finance.vendors
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS vendors_finance_write ON finance.vendors;
CREATE POLICY vendors_finance_write ON finance.vendors
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.vendors TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Vendor Contacts
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.vendor_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES finance.vendors(id) ON DELETE CASCADE,

  name text NOT NULL,
  email text,
  phone text,
  role text,
  is_primary boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vendor_contacts_tenant_vendor
  ON finance.vendor_contacts(tenant_id, vendor_id);

ALTER TABLE finance.vendor_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_contacts_tenant_read ON finance.vendor_contacts;
CREATE POLICY vendor_contacts_tenant_read ON finance.vendor_contacts
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS vendor_contacts_finance_write ON finance.vendor_contacts;
CREATE POLICY vendor_contacts_finance_write ON finance.vendor_contacts
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.vendor_contacts TO authenticated;

-- ─────────────────────────────────────────────────────
-- 5) Audit triggers for parties
-- ─────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_audit_customers ON finance.customers;
CREATE TRIGGER trg_audit_customers
  AFTER INSERT OR UPDATE OR DELETE ON finance.customers
  FOR EACH ROW EXECUTE FUNCTION core.trg_audit_finance();

DROP TRIGGER IF EXISTS trg_audit_vendors ON finance.vendors;
CREATE TRIGGER trg_audit_vendors
  AFTER INSERT OR UPDATE OR DELETE ON finance.vendors
  FOR EACH ROW EXECUTE FUNCTION core.trg_audit_finance();
