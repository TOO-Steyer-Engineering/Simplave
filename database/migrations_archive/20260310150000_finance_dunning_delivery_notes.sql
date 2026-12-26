-- P15: Dunning (Mahnungen) and Delivery Notes (Lieferscheine) tables

-- Dunning: references overdue invoices
CREATE TABLE IF NOT EXISTS finance.dunning_notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  dunning_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'void')),
  dunning_level INTEGER NOT NULL DEFAULT 1 CHECK (dunning_level BETWEEN 1 AND 3),
  invoice_id UUID NOT NULL REFERENCES finance.invoices(id),
  customer_id UUID NOT NULL REFERENCES finance.customers(id),
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  outstanding_amount_minor BIGINT NOT NULL DEFAULT 0,
  fee_amount_minor BIGINT NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes_internal TEXT,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.dunning_notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_dunning"
  ON finance.dunning_notices FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_dunning_tenant ON finance.dunning_notices(tenant_id);
CREATE INDEX idx_dunning_invoice ON finance.dunning_notices(invoice_id);
CREATE INDEX idx_dunning_customer ON finance.dunning_notices(customer_id);
CREATE INDEX idx_dunning_status ON finance.dunning_notices(status);

-- Delivery Notes: references orders
CREATE TABLE IF NOT EXISTS finance.delivery_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  delivery_note_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized', 'void')),
  order_id UUID REFERENCES finance.orders(id),
  customer_id UUID NOT NULL REFERENCES finance.customers(id),
  delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  shipping_address TEXT,
  notes_internal TEXT,
  legal_entity_id UUID REFERENCES public.hr_core_legal_entities(id),
  company_snapshot JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.delivery_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_delivery_notes"
  ON finance.delivery_notes FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_delivery_notes_tenant ON finance.delivery_notes(tenant_id);
CREATE INDEX idx_delivery_notes_order ON finance.delivery_notes(order_id);
CREATE INDEX idx_delivery_notes_customer ON finance.delivery_notes(customer_id);
CREATE INDEX idx_delivery_notes_status ON finance.delivery_notes(status);
