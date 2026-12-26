-- P41: Receipts (Quittungen) – Zahlungs-/Empfangsbestätigungen

CREATE TABLE IF NOT EXISTS finance.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  receipt_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized', 'void')),
  customer_id UUID REFERENCES finance.customers(id),
  payer_name TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (payment_method IN ('bank_transfer', 'cash', 'card', 'other')),
  amount_minor BIGINT NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  reference_text TEXT,
  invoice_id UUID REFERENCES finance.invoices(id),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes_internal TEXT,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_receipts"
  ON finance.receipts FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_receipts_tenant ON finance.receipts(tenant_id);
CREATE INDEX idx_receipts_customer ON finance.receipts(customer_id);
CREATE INDEX idx_receipts_status ON finance.receipts(status);
CREATE INDEX idx_receipts_invoice ON finance.receipts(invoice_id);
