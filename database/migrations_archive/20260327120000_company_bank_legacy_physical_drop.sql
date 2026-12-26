-- PLDG-06: Physischer DROP der Company-Legacy-Bankfelder.
-- Gedroppt: tenant_settings.bank_iban, bank_bic, bank_name;
--          hr_core_legal_entities.bank_iban, bank_bic, bank_name.
-- NICHT betroffen: employees.bank_* (HR-Payroll), parties.bank_* (Vendor/Customer).
--
-- Vorbedingungen (PLDG-01 bis PLDG-05):
-- - Kein produktiver Code liest diese Spalten (Audit grün).
-- - Bootstrap/Backfill-Migrationen (20260324121500, 20260325120000) sind vor diesem
--   DROP gelaufen und haben Daten nach company_bank_accounts kopiert.
-- - company_bank_accounts existiert.
--
-- Idempotent: DROP COLUMN IF EXISTS.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'company_bank_accounts'
  ) THEN
    RAISE EXCEPTION 'PLDG-06: company_bank_accounts fehlt. Bootstrap-Migration 20260324121500 vor DROP ausführen.';
  END IF;
END $$;

-- tenant_settings: Company-Legacy-Bankfelder
ALTER TABLE public.tenant_settings
  DROP COLUMN IF EXISTS bank_iban,
  DROP COLUMN IF EXISTS bank_bic,
  DROP COLUMN IF EXISTS bank_name;

-- hr_core_legal_entities: Company-Legacy-Bankfelder (Rechtsträger-Scope für Firmendokumente)
-- Hinweis: employees.bank_* und parties.bank_* werden ausdrücklich NICHT gedroppt.
ALTER TABLE public.hr_core_legal_entities
  DROP COLUMN IF EXISTS bank_iban,
  DROP COLUMN IF EXISTS bank_bic,
  DROP COLUMN IF EXISTS bank_name;
