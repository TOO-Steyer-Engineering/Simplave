CREATE TABLE IF NOT EXISTS public.company_bank_account_correspondents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  bank_account_id uuid NOT NULL REFERENCES public.company_bank_accounts(id) ON DELETE CASCADE,
  currency_code text NOT NULL,
  bank_name text NOT NULL,
  swift text NOT NULL,
  account_number text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_bank_account_correspondents_currency_chk CHECK (currency_code ~ '^[A-Z]{3}$'),
  UNIQUE (bank_account_id, currency_code)
);

CREATE INDEX IF NOT EXISTS idx_company_bank_correspondents_tenant
  ON public.company_bank_account_correspondents(tenant_id);

CREATE INDEX IF NOT EXISTS idx_company_bank_correspondents_account
  ON public.company_bank_account_correspondents(bank_account_id);

CREATE OR REPLACE FUNCTION public.company_bank_correspondents_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_correspondents_updated_at ON public.company_bank_account_correspondents;
CREATE TRIGGER trg_company_bank_correspondents_updated_at
  BEFORE UPDATE ON public.company_bank_account_correspondents
  FOR EACH ROW EXECUTE FUNCTION public.company_bank_correspondents_set_updated_at();

CREATE OR REPLACE FUNCTION public.company_bank_correspondents_enforce_tenant()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_tenant uuid;
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.company_bank_accounts WHERE id = NEW.bank_account_id;
  IF v_tenant IS NULL OR v_tenant <> NEW.tenant_id THEN
    RAISE EXCEPTION 'company_bank_account_correspondents: tenant mismatch';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_correspondents_enforce_tenant ON public.company_bank_account_correspondents;
CREATE TRIGGER trg_company_bank_correspondents_enforce_tenant
  BEFORE INSERT OR UPDATE ON public.company_bank_account_correspondents
  FOR EACH ROW EXECUTE FUNCTION public.company_bank_correspondents_enforce_tenant();

ALTER TABLE public.company_bank_account_correspondents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_bank_correspondents_tenant_all ON public.company_bank_account_correspondents;
CREATE POLICY company_bank_correspondents_tenant_all ON public.company_bank_account_correspondents
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_bank_account_correspondents TO authenticated;
