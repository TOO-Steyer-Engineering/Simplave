-- AP-Fundament: kanonische Lieferanten-Verbindlichkeiten (Eingangsrechnung / AP-Bestand).
-- Nicht: Vendor Payment Runs (Prozess), Expense Receipts (siehe docs/finance/AP_DOMAIN_RULES.md).

CREATE TABLE IF NOT EXISTS public.finance_accounts_payable (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id uuid REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL,
  vendor_id uuid NOT NULL REFERENCES finance.vendors(id) ON DELETE RESTRICT,
  vendor_invoice_number text NOT NULL,
  issue_date date NOT NULL,
  due_date date NOT NULL,
  currency_code text NOT NULL DEFAULT 'EUR',
  subtotal_minor bigint NOT NULL DEFAULT 0,
  tax_minor bigint NOT NULL DEFAULT 0,
  total_minor bigint NOT NULL,
  paid_minor bigint NOT NULL DEFAULT 0,
  remaining_minor bigint NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'partially_paid', 'paid', 'void')),
  source_type text,
  source_document_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_finance_ap_amounts CHECK (
    subtotal_minor >= 0
    AND tax_minor >= 0
    AND total_minor >= 0
    AND paid_minor >= 0
    AND remaining_minor >= 0
    AND paid_minor + remaining_minor = total_minor
  )
);

CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant ON public.finance_accounts_payable(tenant_id);
CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant_vendor ON public.finance_accounts_payable(tenant_id, vendor_id);
CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant_due ON public.finance_accounts_payable(tenant_id, due_date);
CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant_status ON public.finance_accounts_payable(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant_legal_entity ON public.finance_accounts_payable(tenant_id, legal_entity_id);

COMMENT ON TABLE public.finance_accounts_payable IS 'Kanonischer AP-Bestand (Lieferanten-Verbindlichkeit). Siehe docs/finance/AP_OPEN_ITEMS_DEFINITION.md';

ALTER TABLE public.finance_accounts_payable ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_accounts_payable_select ON public.finance_accounts_payable;
DROP POLICY IF EXISTS finance_accounts_payable_write ON public.finance_accounts_payable;

CREATE POLICY finance_accounts_payable_select ON public.finance_accounts_payable
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

CREATE POLICY finance_accounts_payable_write ON public.finance_accounts_payable
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_accounts_payable TO authenticated;

DROP TRIGGER IF EXISTS trg_finance_accounts_payable_updated_at ON public.finance_accounts_payable;
CREATE TRIGGER trg_finance_accounts_payable_updated_at
  BEFORE UPDATE ON public.finance_accounts_payable
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_core_set_updated_at();
