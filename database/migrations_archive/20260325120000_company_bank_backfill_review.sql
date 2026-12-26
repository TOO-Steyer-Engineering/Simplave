-- BCDR-01: company_bank_migration_review für Backfill-/Review-Ergebnisse
-- BCDR-02: Deterministischer, idempotenter Backfill aus Legacy nach company_bank_accounts
-- Kein DROP von Legacy-Spalten in diesem Paket.

-- ---------------------------------------------------------------------------
-- BCDR-01: Reporting-Tabelle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_bank_migration_review (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_type text NOT NULL,
  source_table text NOT NULL,
  source_reference text NULL,
  detected_issue text NOT NULL,
  review_status text NOT NULL DEFAULT 'open',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT company_bank_migration_review_source_type_chk
    CHECK (source_type IN ('incomplete', 'invalid', 'conflict', 'placeholder_iban', 'duplicate')),
  CONSTRAINT company_bank_migration_review_review_status_chk
    CHECK (review_status IN ('open', 'resolved', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_company_bank_migration_review_tenant
  ON public.company_bank_migration_review(tenant_id);
CREATE INDEX IF NOT EXISTS idx_company_bank_migration_review_status
  ON public.company_bank_migration_review(review_status);
CREATE INDEX IF NOT EXISTS idx_company_bank_migration_review_source_type
  ON public.company_bank_migration_review(source_type);

ALTER TABLE public.company_bank_migration_review ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_bank_migration_review_tenant_all ON public.company_bank_migration_review;
CREATE POLICY company_bank_migration_review_tenant_all ON public.company_bank_migration_review
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON public.company_bank_migration_review TO authenticated;

-- ---------------------------------------------------------------------------
-- BCDR-02: Deterministischer Backfill aus Legacy
-- Regeln: 1) Keine Duplikate (Tenant+Scope+IBAN+BIC+Name), 2) Kein zweites
-- company-Primär wenn bereits eins existiert, 3) Ungültige/Placeholder -> Review
-- 4) Konflikte -> Review, 5) Idempotent
-- ---------------------------------------------------------------------------

-- Backfill aus tenant_settings: nur wenn kein company-Primärkonto existiert
INSERT INTO public.company_bank_accounts (
  tenant_id, legal_entity_id, location_id,
  account_label, account_holder, bank_name, iban, bic, currency_code,
  is_active, is_primary_company, is_primary_legal_entity, is_primary_location,
  sort_order
)
SELECT
  ts.tenant_id, NULL, NULL,
  'Hauptkonto (Backfill)',
  COALESCE(NULLIF(trim(ts.legal_name), ''), t.name, 'Company'),
  COALESCE(NULLIF(trim(ts.bank_name), ''), 'Bank'),
  COALESCE(NULLIF(trim(ts.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN'),
  NULLIF(trim(ts.bank_bic), ''),
  'EUR', true, true, false, false, 10
FROM public.tenant_settings ts
JOIN public.tenants t ON t.id = ts.tenant_id
WHERE (NULLIF(trim(ts.bank_iban), '') IS NOT NULL OR NULLIF(trim(ts.bank_name), '') IS NOT NULL)
  AND NULLIF(trim(ts.bank_iban), '') <> 'MIGRATION_PLACEHOLDER_IBAN'
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.tenant_id = ts.tenant_id AND c.legal_entity_id IS NULL AND c.location_id IS NULL
      AND c.is_primary_company IS TRUE AND c.is_active IS TRUE
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.tenant_id = ts.tenant_id AND c.legal_entity_id IS NULL AND c.location_id IS NULL
      AND c.iban = COALESCE(NULLIF(trim(ts.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN')
      AND (c.bic IS NOT DISTINCT FROM NULLIF(trim(ts.bank_bic), ''))
      AND c.bank_name = COALESCE(NULLIF(trim(ts.bank_name), ''), 'Bank')
  );

-- Placeholder-IBAN: Review-Eintrag statt produktivem Konto
INSERT INTO public.company_bank_migration_review (
  tenant_id, source_type, source_table, source_reference, detected_issue, review_status, details
)
SELECT
  ts.tenant_id, 'placeholder_iban', 'tenant_settings', ts.tenant_id::text,
  'Legacy tenant_settings hat nur Placeholder-IBAN; manuell prüfen.',
  'open', jsonb_build_object('bank_iban', ts.bank_iban, 'bank_name', ts.bank_name)
FROM public.tenant_settings ts
WHERE (NULLIF(trim(ts.bank_iban), '') = 'MIGRATION_PLACEHOLDER_IBAN'
   OR (NULLIF(trim(ts.bank_iban), '') IS NULL AND NULLIF(trim(ts.bank_name), '') IS NOT NULL))
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_migration_review r
    WHERE r.tenant_id = ts.tenant_id AND r.source_type = 'placeholder_iban'
      AND r.source_table = 'tenant_settings' AND r.review_status = 'open'
  );

-- Backfill aus hr_core_legal_entities (legal_entity scope)
INSERT INTO public.company_bank_accounts (
  tenant_id, legal_entity_id, location_id,
  account_label, account_holder, bank_name, iban, bic, currency_code,
  is_active, is_primary_company, is_primary_legal_entity, is_primary_location,
  sort_order
)
SELECT
  le.tenant_id, le.id, NULL,
  le.name || ' Konto (Backfill)',
  le.name,
  COALESCE(NULLIF(trim(le.bank_name), ''), 'Bank'),
  COALESCE(NULLIF(trim(le.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN'),
  NULLIF(trim(le.bank_bic), ''),
  'EUR', true, false, true, false, 20
FROM public.hr_core_legal_entities le
WHERE (NULLIF(trim(le.bank_iban), '') IS NOT NULL OR NULLIF(trim(le.bank_name), '') IS NOT NULL)
  AND NULLIF(trim(le.bank_iban), '') <> 'MIGRATION_PLACEHOLDER_IBAN'
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.legal_entity_id = le.id AND c.location_id IS NULL
      AND c.is_primary_legal_entity IS TRUE AND c.is_active IS TRUE
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.tenant_id = le.tenant_id AND c.legal_entity_id = le.id AND c.location_id IS NULL
      AND c.iban = COALESCE(NULLIF(trim(le.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN')
      AND (c.bic IS NOT DISTINCT FROM NULLIF(trim(le.bank_bic), ''))
      AND c.bank_name = COALESCE(NULLIF(trim(le.bank_name), ''), 'Bank')
  );
