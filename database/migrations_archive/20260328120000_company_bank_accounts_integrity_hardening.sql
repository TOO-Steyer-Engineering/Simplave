-- CBH-01: DB integrity hardening for company_bank_accounts.
-- Enforces: at most one active primary per effective scope; impossible scope combinations forbidden.
-- Existing partial unique indexes already enforce primary uniqueness; this adds CHECK-style protection.
-- Safe on clean environments; if pre-existing data violates, migration will fail with constraint error.

-- Primary-semantics CHECK: primary flags must match scope.
-- company primary => company scope (legal_entity_id and location_id null)
ALTER TABLE public.company_bank_accounts
  DROP CONSTRAINT IF EXISTS company_bank_accounts_primary_scope_chk;

ALTER TABLE public.company_bank_accounts
  ADD CONSTRAINT company_bank_accounts_primary_scope_chk
  CHECK (
    (NOT is_primary_company OR (legal_entity_id IS NULL AND location_id IS NULL))
    AND (NOT is_primary_legal_entity OR (legal_entity_id IS NOT NULL AND location_id IS NULL))
    AND (NOT is_primary_location OR (location_id IS NOT NULL))
  );

-- At most one primary flag true per row
ALTER TABLE public.company_bank_accounts
  DROP CONSTRAINT IF EXISTS company_bank_accounts_single_primary_chk;

ALTER TABLE public.company_bank_accounts
  ADD CONSTRAINT company_bank_accounts_single_primary_chk
  CHECK (
    (CASE WHEN is_primary_company THEN 1 ELSE 0 END
     + CASE WHEN is_primary_legal_entity THEN 1 ELSE 0 END
     + CASE WHEN is_primary_location THEN 1 ELSE 0 END) <= 1
  );
