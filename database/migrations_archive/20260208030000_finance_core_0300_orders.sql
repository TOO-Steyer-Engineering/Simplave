-- =====================================================
-- FINANCE CORE 0300: Orders (Auftraege)
-- Schema: finance
-- Phase-5 project-ready (project_id stub prepared)
-- =====================================================

CREATE TABLE IF NOT EXISTS finance.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,

  order_number text NOT NULL,
  offer_id uuid REFERENCES finance.offers(id) ON DELETE SET NULL,
  customer_id uuid NOT NULL REFERENCES finance.customers(id) ON DELETE RESTRICT,
  customer_contact_id uuid REFERENCES finance.customer_contacts(id) ON DELETE SET NULL,

  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'completed', 'cancelled')),

  order_date date NOT NULL DEFAULT CURRENT_DATE,

  language_code text REFERENCES core.languages(code),
  currency_code text NOT NULL DEFAULT 'EUR' REFERENCES core.currencies(code),

  -- tax_profile_id added in finance_plus migration
  responsible_user_id uuid,

  -- Totals in minor units
  total_net_minor bigint NOT NULL DEFAULT 0,
  total_tax_minor bigint NOT NULL DEFAULT 0,
  total_gross_minor bigint NOT NULL DEFAULT 0,
  rounding_delta_minor int DEFAULT 0,

  notes_internal text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_tenant_number
  ON finance.orders(tenant_id, order_number);

ALTER TABLE finance.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS orders_tenant_read ON finance.orders;
CREATE POLICY orders_tenant_read ON finance.orders
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS orders_finance_write ON finance.orders;
CREATE POLICY orders_finance_write ON finance.orders
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.orders TO authenticated;

-- Audit trigger
DROP TRIGGER IF EXISTS trg_audit_orders ON finance.orders;
CREATE TRIGGER trg_audit_orders
  AFTER INSERT OR UPDATE OR DELETE ON finance.orders
  FOR EACH ROW EXECUTE FUNCTION core.trg_audit_finance();
