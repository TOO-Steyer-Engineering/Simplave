-- TDS-02: Add explicit bank preference to template and branding profile
-- Canonical persistence: template_definitions (per template), company_branding (tenant-wide letterhead)
-- No backfill; existing rows remain null and use resolver fallback chain.
--
-- SMRF: Foreign keys to public.company_bank_accounts(id) are NOT declared here because that table
-- is created later in 20260324121500_company_bank_accounts.sql (migration order). The FK constraints
-- are applied in 20260504130000_template_profile_bank_account_fk_after_company_bank_accounts.sql.

-- templates_core.template_definitions: template-level bank preference
ALTER TABLE templates_core.template_definitions
  ADD COLUMN IF NOT EXISTS bank_account_id uuid NULL;

CREATE INDEX IF NOT EXISTS idx_template_definitions_bank_account
  ON templates_core.template_definitions(bank_account_id)
  WHERE bank_account_id IS NOT NULL;

-- core.company_branding: branding/letterhead profile bank preference
ALTER TABLE core.company_branding
  ADD COLUMN IF NOT EXISTS bank_account_id uuid NULL;

CREATE INDEX IF NOT EXISTS idx_company_branding_bank_account
  ON core.company_branding(bank_account_id)
  WHERE bank_account_id IS NOT NULL;

-- Tenant consistency: bank_account must belong to same tenant
-- company_bank_accounts RLS already enforces tenant_id; application code must verify
-- when setting bank_account_id that the account.tenant_id matches branding/template tenant_id.
COMMENT ON COLUMN templates_core.template_definitions.bank_account_id IS
  'TDS-02: Explicit company bank account for this template. Null = use resolver chain.';
COMMENT ON COLUMN core.company_branding.bank_account_id IS
  'TDS-02: Explicit company bank account for letterhead/branding. Null = use resolver chain.';
