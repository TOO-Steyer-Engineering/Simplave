-- SMRF: Apply deferred FK from TDS-02 (20260322120000_template_profile_bank_account_id.sql) after
-- public.company_bank_accounts exists (20260324121500_company_bank_accounts.sql).
-- Safe for full replay: runs only after the table and columns are present.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'template_definitions_bank_account_id_fkey'
  ) THEN
    ALTER TABLE templates_core.template_definitions
      ADD CONSTRAINT template_definitions_bank_account_id_fkey
      FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_branding_bank_account_id_fkey'
  ) THEN
    ALTER TABLE core.company_branding
      ADD CONSTRAINT company_branding_bank_account_id_fkey
      FOREIGN KEY (bank_account_id) REFERENCES public.company_bank_accounts(id) ON DELETE SET NULL;
  END IF;
END $$;
