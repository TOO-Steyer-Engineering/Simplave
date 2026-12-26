-- =====================================================
-- FINANCE CORE 0400: Invoices (Rechnungen) – legally compliant
-- Schema: finance
-- Includes snapshots, payments, delete protection
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Invoices
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,

  invoice_number text NOT NULL,
  customer_id uuid NOT NULL REFERENCES finance.customers(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES finance.orders(id) ON DELETE SET NULL,

  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'partial', 'paid', 'cancelled')),

  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,

  language_code text REFERENCES core.languages(code),
  currency_code text NOT NULL DEFAULT 'EUR' REFERENCES core.currencies(code),

  -- tax_profile_id added in finance_plus migration

  -- Legal snapshots (immutable once sent)
  customer_snapshot jsonb,             -- name, VAT-ID, addresses at send time
  issuer_snapshot jsonb,               -- tenant/company data at send time
  payment_terms_snapshot text,

  -- Send & cancellation tracking
  sent_at timestamptz,
  sent_to jsonb,                       -- array of recipients
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancel_reason text,
  replaces_invoice_id uuid REFERENCES finance.invoices(id) ON DELETE SET NULL,

  -- Totals in minor units
  total_net_minor bigint NOT NULL DEFAULT 0,
  total_tax_minor bigint NOT NULL DEFAULT 0,
  total_gross_minor bigint NOT NULL DEFAULT 0,
  rounding_delta_minor int DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_tenant_number
  ON finance.invoices(tenant_id, invoice_number);

ALTER TABLE finance.invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS invoices_tenant_read ON finance.invoices;
CREATE POLICY invoices_tenant_read ON finance.invoices
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS invoices_finance_write ON finance.invoices;
CREATE POLICY invoices_finance_write ON finance.invoices
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.invoices TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Invoice Items (Positionen)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES finance.invoices(id) ON DELETE CASCADE,

  position int NOT NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1,
  unit text,
  unit_price_minor bigint NOT NULL DEFAULT 0,

  -- tax_rate_id added in finance_plus migration
  total_net_minor bigint NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_invoice_items_position
  ON finance.invoice_items(invoice_id, position);

ALTER TABLE finance.invoice_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS invoice_items_tenant_read ON finance.invoice_items;
CREATE POLICY invoice_items_tenant_read ON finance.invoice_items
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS invoice_items_finance_write ON finance.invoice_items;
CREATE POLICY invoice_items_finance_write ON finance.invoice_items
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.invoice_items TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Invoice Payments
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.invoice_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES finance.invoices(id) ON DELETE CASCADE,

  amount_minor bigint NOT NULL,
  currency_code text NOT NULL DEFAULT 'EUR' REFERENCES core.currencies(code),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  method text,                         -- e.g. "bank_transfer", "cash", "card"
  reference text,                      -- e.g. bank reference number

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE finance.invoice_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS invoice_payments_tenant_read ON finance.invoice_payments;
CREATE POLICY invoice_payments_tenant_read ON finance.invoice_payments
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS invoice_payments_finance_write ON finance.invoice_payments;
CREATE POLICY invoice_payments_finance_write ON finance.invoice_payments
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.invoice_payments TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Delete protection for sent/paid invoices
--    Only draft invoices can be deleted; sent+ must be cancelled
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION finance.trg_invoice_delete_protect()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status NOT IN ('draft') THEN
    RAISE EXCEPTION 'Invoice % (status: %) cannot be deleted. Cancel instead.',
      OLD.invoice_number, OLD.status;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoice_delete_protect ON finance.invoices;
CREATE TRIGGER trg_invoice_delete_protect
  BEFORE DELETE ON finance.invoices
  FOR EACH ROW EXECUTE FUNCTION finance.trg_invoice_delete_protect();

-- ─────────────────────────────────────────────────────
-- 5) Auto-update invoice status on payment
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION finance.trg_invoice_payment_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = finance, public
AS $$
DECLARE
  v_total_paid bigint;
  v_invoice_total bigint;
  v_current_status text;
BEGIN
  SELECT COALESCE(SUM(amount_minor), 0) INTO v_total_paid
  FROM finance.invoice_payments
  WHERE invoice_id = NEW.invoice_id;

  SELECT total_gross_minor, status INTO v_invoice_total, v_current_status
  FROM finance.invoices
  WHERE id = NEW.invoice_id;

  -- Only auto-update if invoice is sent or partial
  IF v_current_status IN ('sent', 'partial') THEN
    IF v_total_paid >= v_invoice_total THEN
      UPDATE finance.invoices SET status = 'paid' WHERE id = NEW.invoice_id;
    ELSIF v_total_paid > 0 THEN
      UPDATE finance.invoices SET status = 'partial' WHERE id = NEW.invoice_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoice_payment_status ON finance.invoice_payments;
CREATE TRIGGER trg_invoice_payment_status
  AFTER INSERT ON finance.invoice_payments
  FOR EACH ROW EXECUTE FUNCTION finance.trg_invoice_payment_status();

-- ─────────────────────────────────────────────────────
-- 6) Audit triggers
-- ─────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_audit_invoices ON finance.invoices;
CREATE TRIGGER trg_audit_invoices
  AFTER INSERT OR UPDATE OR DELETE ON finance.invoices
  FOR EACH ROW EXECUTE FUNCTION core.trg_audit_finance();
