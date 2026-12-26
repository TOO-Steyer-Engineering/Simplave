-- VPER-01: Kanonisches Datenmodell für Vendor Payment Runs und Export Batches.
-- Tenant-sicher, FK zu company_bank_accounts, kompatibel mit company_bank_account_capabilities.

CREATE TABLE IF NOT EXISTS public.vendor_payment_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'validated', 'exported', 'cancelled')),
  bank_account_id uuid NOT NULL REFERENCES public.company_bank_accounts(id) ON DELETE RESTRICT,
  export_profile_code text NULL,
  execution_purpose text NOT NULL DEFAULT 'vendor_payments'
    CHECK (execution_purpose IN ('vendor_payments')),
  currency_code text NOT NULL DEFAULT 'EUR',
  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  exported_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  validation_summary_json jsonb NULL,
  notes text NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vendor_payment_runs_tenant_run_number
  ON public.vendor_payment_runs(tenant_id, run_number);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_runs_tenant
  ON public.vendor_payment_runs(tenant_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_runs_bank_account
  ON public.vendor_payment_runs(bank_account_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_runs_status
  ON public.vendor_payment_runs(tenant_id, status);

CREATE OR REPLACE FUNCTION public.vendor_payment_runs_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_runs_updated_at ON public.vendor_payment_runs;
CREATE TRIGGER trg_vendor_payment_runs_updated_at
  BEFORE UPDATE ON public.vendor_payment_runs
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_runs_set_updated_at();

ALTER TABLE public.vendor_payment_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_payment_runs_tenant ON public.vendor_payment_runs;
CREATE POLICY vendor_payment_runs_tenant ON public.vendor_payment_runs
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

-- Tenant-check: bank_account_id muss zum gleichen Tenant gehören
CREATE OR REPLACE FUNCTION public.vendor_payment_runs_enforce_tenant_bank()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts
    WHERE id = NEW.bank_account_id AND tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'bank_account_id must belong to same tenant';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_runs_tenant_bank ON public.vendor_payment_runs;
CREATE TRIGGER trg_vendor_payment_runs_tenant_bank
  BEFORE INSERT OR UPDATE ON public.vendor_payment_runs
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_runs_enforce_tenant_bank();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_payment_runs TO authenticated;

-- vendor_payment_run_items
CREATE TABLE IF NOT EXISTS public.vendor_payment_run_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.vendor_payment_runs(id) ON DELETE CASCADE,
  source_type text NOT NULL
    CHECK (source_type IN ('manual', 'invoice', 'credit_note', 'order')),
  source_id uuid NULL,
  payee_vendor_id uuid NOT NULL REFERENCES finance.vendors(id) ON DELETE RESTRICT,
  amount_gross numeric(18, 4) NOT NULL CHECK (amount_gross > 0),
  currency_code text NOT NULL DEFAULT 'EUR',
  payment_reference text NULL,
  remittance_text text NULL,
  item_status text NOT NULL DEFAULT 'included'
    CHECK (item_status IN ('included', 'skipped', 'exported', 'cancelled')),
  snapshot_json jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_items_tenant
  ON public.vendor_payment_run_items(tenant_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_items_run
  ON public.vendor_payment_run_items(run_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_items_payee
  ON public.vendor_payment_run_items(payee_vendor_id);

ALTER TABLE public.vendor_payment_run_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_payment_run_items_tenant ON public.vendor_payment_run_items;
CREATE POLICY vendor_payment_run_items_tenant ON public.vendor_payment_run_items
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

-- Tenant-check: payee_vendor_id muss zum gleichen Tenant gehören
CREATE OR REPLACE FUNCTION public.vendor_payment_run_items_enforce_tenant_vendor()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM finance.vendors
    WHERE id = NEW.payee_vendor_id AND tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'payee_vendor_id must belong to same tenant';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.vendor_payment_runs
    WHERE id = NEW.run_id AND tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'run_id must belong to same tenant';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_run_items_tenant ON public.vendor_payment_run_items;
CREATE TRIGGER trg_vendor_payment_run_items_tenant
  BEFORE INSERT OR UPDATE ON public.vendor_payment_run_items
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_run_items_enforce_tenant_vendor();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_payment_run_items TO authenticated;
