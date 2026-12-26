-- OBO-01: Explizite Bankverbindung auf Dokumentebene für Angebote
-- Erfordert public.company_bank_accounts (20260324121500).

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS bank_account_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'offers_bank_account_id_fkey'
      AND table_schema = 'finance' AND table_name = 'offers'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'finance' AND table_name = 'offers' AND column_name = 'bank_account_id'
  ) THEN
    ALTER TABLE finance.offers
      ADD CONSTRAINT offers_bank_account_id_fkey
      FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finance_offers_bank_account
  ON finance.offers(bank_account_id)
  WHERE bank_account_id IS NOT NULL;

CREATE OR REPLACE FUNCTION finance.offers_enforce_bank_account_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = finance, public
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
    RAISE EXCEPTION 'finance.offers: bank_account_id tenant mismatch or unknown account';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_offers_enforce_bank_account_tenant ON finance.offers;
CREATE TRIGGER trg_offers_enforce_bank_account_tenant
  BEFORE INSERT OR UPDATE OF bank_account_id, tenant_id ON finance.offers
  FOR EACH ROW
  EXECUTE FUNCTION finance.offers_enforce_bank_account_tenant();

COMMENT ON COLUMN finance.offers.bank_account_id IS
  'OBO: Optional explicit company bank for offer. Null = fallback to location/legal_entity/company resolver.';
