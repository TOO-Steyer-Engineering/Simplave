-- P42a: Expense Receipts (Ausgabenbelege) – interne Ausgabennachweise

CREATE TABLE IF NOT EXISTS finance.expense_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  expense_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'void')),
  title TEXT NOT NULL,
  vendor_name TEXT,
  amount_minor BIGINT NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('travel', 'material', 'office', 'software', 'other')),
  notes_internal TEXT,
  receipt_attachment_id UUID,
  project_id UUID,
  submitted_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.expense_receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_expense_receipts"
  ON finance.expense_receipts FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_expense_receipts_tenant ON finance.expense_receipts(tenant_id);
CREATE INDEX idx_expense_receipts_status ON finance.expense_receipts(status);
CREATE INDEX idx_expense_receipts_category ON finance.expense_receipts(category);
CREATE INDEX idx_expense_receipts_submitted_by ON finance.expense_receipts(submitted_by);
CREATE INDEX idx_expense_receipts_project ON finance.expense_receipts(project_id);
