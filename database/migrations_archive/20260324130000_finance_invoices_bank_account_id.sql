-- DBO-01: Explizite Bankverbindung auf Dokumentebene für Rechnungen
-- Erfordert company_bank_accounts (20260324121500).

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS bank_account_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'finance_invoices_bank_account_id_fkey'
      AND table_schema = 'public' AND table_name = 'finance_invoices'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'finance_invoices' AND column_name = 'bank_account_id'
  ) THEN
    ALTER TABLE public.finance_invoices
      ADD CONSTRAINT finance_invoices_bank_account_id_fkey
      FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finance_invoices_bank_account
  ON public.finance_invoices(bank_account_id)
  WHERE bank_account_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.finance_invoices_enforce_bank_account_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_bank_tenant uuid;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT c.tenant_id INTO v_bank_tenant
  FROM public.company_bank_accounts c
  WHERE c.id = NEW.bank_account_id;
  IF v_bank_tenant IS NULL OR v_bank_tenant IS DISTINCT FROM NEW.tenant_id THEN
    RAISE EXCEPTION 'finance_invoices: bank_account_id tenant mismatch or unknown account';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_finance_invoices_enforce_bank_account_tenant ON public.finance_invoices;
CREATE TRIGGER trg_finance_invoices_enforce_bank_account_tenant
  BEFORE INSERT OR UPDATE OF bank_account_id, tenant_id ON public.finance_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_invoices_enforce_bank_account_tenant();

COMMENT ON COLUMN public.finance_invoices.bank_account_id IS
  'DBO: Optional explicit company bank for invoice. Null = fallback to location/legal_entity/company resolver.';
