-- P3: Finance Credit Notes table
-- Follows the canonical document type pattern from Invoices/Orders

CREATE TABLE IF NOT EXISTS finance.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  credit_note_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized', 'void')),
  customer_id UUID NOT NULL REFERENCES finance.customers(id),
  invoice_id UUID REFERENCES finance.invoices(id),
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  total_net_minor BIGINT NOT NULL DEFAULT 0,
  total_gross_minor BIGINT NOT NULL DEFAULT 0,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT,
  notes_internal TEXT,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.credit_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit_notes_tenant_isolation" ON finance.credit_notes
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY "credit_notes_select" ON finance.credit_notes
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY "credit_notes_insert" ON finance.credit_notes
  FOR INSERT WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY "credit_notes_update" ON finance.credit_notes
  FOR UPDATE USING (tenant_id = public.current_tenant_id());

COMMENT ON TABLE finance.credit_notes IS 'P3: Credit notes (Gutschriften) – references original invoice, follows draft→finalized→void lifecycle';
