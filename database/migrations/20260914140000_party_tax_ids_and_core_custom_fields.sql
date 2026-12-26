-- Party tax domicile + generic tax_id slots (customers/vendors),
-- tenant tax-id profile overrides, and Core access to finance_plus
-- custom fields for customers/vendors (offers/invoices stay Plus-gated).
-- Idempotent. Does NOT drop vat_id / tax_number.

BEGIN;

-- ─────────────────────────────────────────────────────
-- 1) Tax domicile + slots on finance.customers / finance.vendors
--    (verified: app writes via .schema("finance").from("customers"|"vendors");
--     real tables from finance_core_0100_parties, not views)
-- ─────────────────────────────────────────────────────
ALTER TABLE finance.customers
  ADD COLUMN IF NOT EXISTS tax_domicile_country_code text,
  ADD COLUMN IF NOT EXISTS tax_id_1 text,
  ADD COLUMN IF NOT EXISTS tax_id_2 text,
  ADD COLUMN IF NOT EXISTS tax_id_3 text,
  ADD COLUMN IF NOT EXISTS tax_id_4 text;

ALTER TABLE finance.vendors
  ADD COLUMN IF NOT EXISTS tax_domicile_country_code text,
  ADD COLUMN IF NOT EXISTS tax_id_1 text,
  ADD COLUMN IF NOT EXISTS tax_id_2 text,
  ADD COLUMN IF NOT EXISTS tax_id_3 text,
  ADD COLUMN IF NOT EXISTS tax_id_4 text;

COMMENT ON COLUMN finance.customers.tax_domicile_country_code IS
  'ISO-3166-1 alpha-2 Steuerdomizil; steuert sichtbare tax_id-Slots (unabhängig von Adresse).';
COMMENT ON COLUMN finance.vendors.tax_domicile_country_code IS
  'ISO-3166-1 alpha-2 Steuerdomizil; steuert sichtbare tax_id-Slots (unabhängig von Adresse).';
COMMENT ON COLUMN finance.customers.tax_id_1 IS
  'Generischer Steuer-/Business-ID-Slot 1; Write-Through nach vat_id in der App.';
COMMENT ON COLUMN finance.customers.tax_id_2 IS
  'Generischer Steuer-/Business-ID-Slot 2; Write-Through nach tax_number in der App.';
COMMENT ON COLUMN finance.vendors.tax_id_1 IS
  'Generischer Steuer-/Business-ID-Slot 1; Write-Through nach vat_id in der App.';
COMMENT ON COLUMN finance.vendors.tax_id_2 IS
  'Generischer Steuer-/Business-ID-Slot 2; Write-Through nach tax_number in der App.';

-- One-time backfill from legacy columns (do not clear vat_id / tax_number).
UPDATE finance.customers
SET tax_id_1 = vat_id
WHERE tax_id_1 IS NULL AND vat_id IS NOT NULL;

UPDATE finance.customers
SET tax_id_2 = tax_number
WHERE tax_id_2 IS NULL AND tax_number IS NOT NULL;

UPDATE finance.vendors
SET tax_id_1 = vat_id
WHERE tax_id_1 IS NULL AND vat_id IS NOT NULL;

UPDATE finance.vendors
SET tax_id_2 = tax_number
WHERE tax_id_2 IS NULL AND tax_number IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- 2) Mandanten-Overrides für Land-Slot-Profile
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.tenant_tax_id_profile_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code text NOT NULL,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 4),
  label_override text,
  required_override boolean,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, country_code, slot)
);

COMMENT ON TABLE finance.tenant_tax_id_profile_overrides IS
  'Mandanten-Overrides für System-Steuer-ID-Slots (Label/Pflicht/enabled) pro Land; Reset = Zeilen löschen.';

ALTER TABLE finance.tenant_tax_id_profile_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_tax_id_profile_overrides_read
  ON finance.tenant_tax_id_profile_overrides;
CREATE POLICY tenant_tax_id_profile_overrides_read
  ON finance.tenant_tax_id_profile_overrides
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS tenant_tax_id_profile_overrides_write
  ON finance.tenant_tax_id_profile_overrides;
CREATE POLICY tenant_tax_id_profile_overrides_write
  ON finance.tenant_tax_id_profile_overrides
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE
  ON finance.tenant_tax_id_profile_overrides TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) finance_plus.custom_fields: module + entity_type CHECKs
-- ─────────────────────────────────────────────────────
ALTER TABLE finance_plus.custom_fields
  DROP CONSTRAINT IF EXISTS custom_fields_module_check;
ALTER TABLE finance_plus.custom_fields
  ADD CONSTRAINT custom_fields_module_check
  CHECK (module IN ('customers', 'vendors', 'offers', 'invoices'));

ALTER TABLE finance_plus.custom_field_values
  DROP CONSTRAINT IF EXISTS custom_field_values_entity_type_check;
ALTER TABLE finance_plus.custom_field_values
  ADD CONSTRAINT custom_field_values_entity_type_check
  CHECK (entity_type IN ('customer', 'vendor', 'offer', 'invoice'));

-- ─────────────────────────────────────────────────────
-- 4) RLS: customers/vendors Core (has_finance_role only);
--    offers/invoices remain Plus-gated
-- ─────────────────────────────────────────────────────
DROP POLICY IF EXISTS custom_fields_read ON finance_plus.custom_fields;
CREATE POLICY custom_fields_read ON finance_plus.custom_fields
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      module IN ('customers', 'vendors')
      OR public.has_finance_plus()
    )
  );

DROP POLICY IF EXISTS custom_fields_write ON finance_plus.custom_fields;
CREATE POLICY custom_fields_write ON finance_plus.custom_fields
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      module IN ('customers', 'vendors')
      OR public.has_finance_plus()
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      module IN ('customers', 'vendors')
      OR public.has_finance_plus()
    )
  );

DROP POLICY IF EXISTS custom_field_values_read ON finance_plus.custom_field_values;
CREATE POLICY custom_field_values_read ON finance_plus.custom_field_values
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      entity_type IN ('customer', 'vendor')
      OR public.has_finance_plus()
    )
  );

DROP POLICY IF EXISTS custom_field_values_write ON finance_plus.custom_field_values;
CREATE POLICY custom_field_values_write ON finance_plus.custom_field_values
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      entity_type IN ('customer', 'vendor')
      OR public.has_finance_plus()
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      entity_type IN ('customer', 'vendor')
      OR public.has_finance_plus()
    )
  );

COMMIT;
