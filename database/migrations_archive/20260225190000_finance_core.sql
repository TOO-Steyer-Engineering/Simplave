-- F9-DB-01: Finance Core tables (customers, invoices, invoice_items, payments) + RLS
-- RLS: Select/write only if tenant match AND (has_permission('finance.manage') OR has_tenant_role(['admin','office','Finance','finance']))

CREATE OR REPLACE FUNCTION public.finance_core_can_manage()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('finance.manage')
    OR public.has_tenant_role(array['admin','IT/Admin','office','Finance','finance']);
$$;

GRANT EXECUTE ON FUNCTION public.finance_core_can_manage() TO authenticated;

-- finance_customers
CREATE TABLE IF NOT EXISTS public.finance_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_number text,
  name text NOT NULL,
  legal_name text,
  email text,
  phone text,
  address_line1 text,
  address_line2 text,
  postal_code text,
  city text,
  country_code text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_customers_tenant ON public.finance_customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_finance_customers_name ON public.finance_customers(tenant_id, name);

ALTER TABLE public.finance_customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_customers_select ON public.finance_customers;
DROP POLICY IF EXISTS finance_customers_write ON public.finance_customers;

CREATE POLICY finance_customers_select ON public.finance_customers
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

CREATE POLICY finance_customers_write ON public.finance_customers
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_customers TO authenticated;

-- finance_invoices
CREATE TABLE IF NOT EXISTS public.finance_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.finance_customers(id) ON DELETE RESTRICT,
  invoice_number text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','paid','void','overdue')),
  issue_date date,
  due_date date,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  tax_amount numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  currency_code text NOT NULL DEFAULT 'EUR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_invoices_tenant ON public.finance_invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_finance_invoices_customer ON public.finance_invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_finance_invoices_status ON public.finance_invoices(tenant_id, status);

ALTER TABLE public.finance_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_invoices_select ON public.finance_invoices;
DROP POLICY IF EXISTS finance_invoices_write ON public.finance_invoices;

CREATE POLICY finance_invoices_select ON public.finance_invoices
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

CREATE POLICY finance_invoices_write ON public.finance_invoices
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_invoices TO authenticated;

-- finance_invoice_items
CREATE TABLE IF NOT EXISTS public.finance_invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.finance_invoices(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(14,4) NOT NULL DEFAULT 1,
  unit_price numeric(14,4) NOT NULL DEFAULT 0,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_invoice_items_invoice ON public.finance_invoice_items(invoice_id);

ALTER TABLE public.finance_invoice_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_invoice_items_select ON public.finance_invoice_items;
DROP POLICY IF EXISTS finance_invoice_items_write ON public.finance_invoice_items;

CREATE POLICY finance_invoice_items_select ON public.finance_invoice_items
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

CREATE POLICY finance_invoice_items_write ON public.finance_invoice_items
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_invoice_items TO authenticated;

-- finance_payments
CREATE TABLE IF NOT EXISTS public.finance_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES public.finance_invoices(id) ON DELETE SET NULL,
  amount numeric(14,2) NOT NULL,
  currency_code text NOT NULL DEFAULT 'EUR',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','succeeded','failed','refunded')),
  paid_at timestamptz,
  reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_payments_tenant ON public.finance_payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_finance_payments_invoice ON public.finance_payments(invoice_id);

ALTER TABLE public.finance_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_payments_select ON public.finance_payments;
DROP POLICY IF EXISTS finance_payments_write ON public.finance_payments;

CREATE POLICY finance_payments_select ON public.finance_payments
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

CREATE POLICY finance_payments_write ON public.finance_payments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_payments TO authenticated;

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.finance_core_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_finance_customers_updated_at ON public.finance_customers;
CREATE TRIGGER trg_finance_customers_updated_at
  BEFORE UPDATE ON public.finance_customers
  FOR EACH ROW EXECUTE FUNCTION public.finance_core_set_updated_at();

DROP TRIGGER IF EXISTS trg_finance_invoices_updated_at ON public.finance_invoices;
CREATE TRIGGER trg_finance_invoices_updated_at
  BEFORE UPDATE ON public.finance_invoices
  FOR EACH ROW EXECUTE FUNCTION public.finance_core_set_updated_at();

DROP TRIGGER IF EXISTS trg_finance_invoice_items_updated_at ON public.finance_invoice_items;
CREATE TRIGGER trg_finance_invoice_items_updated_at
  BEFORE UPDATE ON public.finance_invoice_items
  FOR EACH ROW EXECUTE FUNCTION public.finance_core_set_updated_at();

DROP TRIGGER IF EXISTS trg_finance_payments_updated_at ON public.finance_payments;
CREATE TRIGGER trg_finance_payments_updated_at
  BEFORE UPDATE ON public.finance_payments
  FOR EACH ROW EXECUTE FUNCTION public.finance_core_set_updated_at();
