-- P42b: Payment Confirmations (Zahlungsbestätigungen)

CREATE TABLE IF NOT EXISTS finance.payment_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  confirmation_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'confirmed', 'void')),
  invoice_id UUID REFERENCES finance.invoices(id),
  customer_id UUID REFERENCES finance.customers(id),
  payer_name TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (payment_method IN ('bank_transfer', 'cash', 'card', 'other')),
  amount_minor BIGINT NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_text TEXT,
  notes_internal TEXT,
  attachment_id UUID,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  confirmed_by UUID REFERENCES auth.users(id),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.payment_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_payment_confirmations"
  ON finance.payment_confirmations FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_payment_confirmations_tenant ON finance.payment_confirmations(tenant_id);
CREATE INDEX idx_payment_confirmations_status ON finance.payment_confirmations(status);
CREATE INDEX idx_payment_confirmations_invoice ON finance.payment_confirmations(invoice_id);
CREATE INDEX idx_payment_confirmations_customer ON finance.payment_confirmations(customer_id);
CREATE INDEX idx_payment_confirmations_payer ON finance.payment_confirmations(payer_name);
