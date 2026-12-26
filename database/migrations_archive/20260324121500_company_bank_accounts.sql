-- CB-01 / CB-03: Canonical company bank accounts + idempotent legacy bootstrap
-- Company-only bank data (not customers/vendors/employees).

-- Ensure legal entity legacy bank columns exist for bootstrap source
ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS bank_iban text,
  ADD COLUMN IF NOT EXISTS bank_bic text,
  ADD COLUMN IF NOT EXISTS bank_name text;

CREATE TABLE IF NOT EXISTS public.company_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id uuid NULL REFERENCES public.hr_core_legal_entities(id) ON DELETE CASCADE,
  location_id uuid NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  code text NULL,
  account_label text NOT NULL,
  account_holder text NOT NULL,
  bank_name text NOT NULL,
  iban text NOT NULL,
  bic text NULL,
  currency_code text NOT NULL DEFAULT 'EUR',
  country_code text NULL,
  account_purpose text NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_primary_company boolean NOT NULL DEFAULT false,
  is_primary_legal_entity boolean NOT NULL DEFAULT false,
  is_primary_location boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 100,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT company_bank_accounts_scope_chk CHECK (
    (legal_entity_id IS NULL AND location_id IS NULL)
    OR (legal_entity_id IS NOT NULL AND location_id IS NULL)
    OR (location_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_company_bank_accounts_tenant
  ON public.company_bank_accounts(tenant_id);

CREATE INDEX IF NOT EXISTS idx_company_bank_accounts_legal_entity
  ON public.company_bank_accounts(legal_entity_id)
  WHERE legal_entity_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_company_bank_accounts_location
  ON public.company_bank_accounts(location_id)
  WHERE location_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_company_bank_accounts_tenant_active_sort
  ON public.company_bank_accounts(tenant_id, is_active, sort_order);

CREATE UNIQUE INDEX IF NOT EXISTS company_bank_accounts_uq_primary_company_active
  ON public.company_bank_accounts(tenant_id)
  WHERE is_primary_company IS TRUE AND is_active IS TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS company_bank_accounts_uq_primary_le_active
  ON public.company_bank_accounts(legal_entity_id)
  WHERE is_primary_legal_entity IS TRUE AND is_active IS TRUE AND legal_entity_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS company_bank_accounts_uq_primary_loc_active
  ON public.company_bank_accounts(location_id)
  WHERE is_primary_location IS TRUE AND is_active IS TRUE AND location_id IS NOT NULL;

-- updated_at
CREATE OR REPLACE FUNCTION public.company_bank_accounts_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_accounts_updated_at ON public.company_bank_accounts;
CREATE TRIGGER trg_company_bank_accounts_updated_at
  BEFORE UPDATE ON public.company_bank_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.company_bank_accounts_set_updated_at();

-- Tenant consistency for FK targets
CREATE OR REPLACE FUNCTION public.company_bank_accounts_enforce_tenant_scope()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_le_tenant uuid;
  v_loc_tenant uuid;
  v_loc_le uuid;
BEGIN
  IF NEW.legal_entity_id IS NOT NULL THEN
    SELECT le.tenant_id INTO v_le_tenant
    FROM public.hr_core_legal_entities le
    WHERE le.id = NEW.legal_entity_id;
    IF v_le_tenant IS NULL OR v_le_tenant <> NEW.tenant_id THEN
      RAISE EXCEPTION 'company_bank_accounts: legal_entity_id tenant mismatch';
    END IF;
  END IF;

  IF NEW.location_id IS NOT NULL THEN
    SELECT l.tenant_id, l.legal_entity_id INTO v_loc_tenant, v_loc_le
    FROM public.locations l
    WHERE l.id = NEW.location_id;
    IF v_loc_tenant IS NULL OR v_loc_tenant <> NEW.tenant_id THEN
      RAISE EXCEPTION 'company_bank_accounts: location_id tenant mismatch';
    END IF;
    IF NEW.legal_entity_id IS NOT NULL AND v_loc_le IS NOT NULL
       AND v_loc_le IS DISTINCT FROM NEW.legal_entity_id THEN
      RAISE EXCEPTION 'company_bank_accounts: legal_entity_id does not match location legal_entity_id';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_accounts_enforce_tenant_scope ON public.company_bank_accounts;
CREATE TRIGGER trg_company_bank_accounts_enforce_tenant_scope
  BEFORE INSERT OR UPDATE ON public.company_bank_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.company_bank_accounts_enforce_tenant_scope();

ALTER TABLE public.company_bank_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_bank_accounts_tenant_all ON public.company_bank_accounts;
CREATE POLICY company_bank_accounts_tenant_all ON public.company_bank_accounts
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_bank_accounts TO authenticated;

-- ---------------------------------------------------------------------------
-- CB-03: Idempotent bootstrap from tenant_settings + legal_entities (legacy)
-- ---------------------------------------------------------------------------

INSERT INTO public.company_bank_accounts (
  tenant_id,
  legal_entity_id,
  location_id,
  account_label,
  account_holder,
  bank_name,
  iban,
  bic,
  currency_code,
  is_active,
  is_primary_company,
  is_primary_legal_entity,
  is_primary_location,
  sort_order
)
SELECT
  ts.tenant_id,
  NULL,
  NULL,
  'Hauptkonto (migriert)',
  COALESCE(NULLIF(trim(ts.legal_name), ''), t.name, 'Company'),
  COALESCE(NULLIF(trim(ts.bank_name), ''), 'Bank'),
  COALESCE(NULLIF(trim(ts.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN'),
  NULLIF(trim(ts.bank_bic), ''),
  'EUR',
  true,
  true,
  false,
  false,
  10
FROM public.tenant_settings ts
JOIN public.tenants t ON t.id = ts.tenant_id
WHERE (NULLIF(trim(ts.bank_iban), '') IS NOT NULL OR NULLIF(trim(ts.bank_name), '') IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.tenant_id = ts.tenant_id
      AND c.legal_entity_id IS NULL
      AND c.location_id IS NULL
      AND c.is_primary_company IS TRUE
      AND c.is_active IS TRUE
  );

INSERT INTO public.company_bank_accounts (
  tenant_id,
  legal_entity_id,
  location_id,
  account_label,
  account_holder,
  bank_name,
  iban,
  bic,
  currency_code,
  is_active,
  is_primary_company,
  is_primary_legal_entity,
  is_primary_location,
  sort_order
)
SELECT
  le.tenant_id,
  le.id,
  NULL,
  le.name || ' Konto (migriert)',
  le.name,
  COALESCE(NULLIF(trim(le.bank_name), ''), 'Bank'),
  COALESCE(NULLIF(trim(le.bank_iban), ''), 'MIGRATION_PLACEHOLDER_IBAN'),
  NULLIF(trim(le.bank_bic), ''),
  'EUR',
  true,
  false,
  true,
  false,
  20
FROM public.hr_core_legal_entities le
WHERE (NULLIF(trim(le.bank_iban), '') IS NOT NULL OR NULLIF(trim(le.bank_name), '') IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts c
    WHERE c.legal_entity_id = le.id
      AND c.location_id IS NULL
      AND c.is_primary_legal_entity IS TRUE
      AND c.is_active IS TRUE
  );
