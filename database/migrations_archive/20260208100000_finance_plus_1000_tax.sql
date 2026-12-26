-- =====================================================
-- FINANCE PLUS 1000: Tax Profiles & Rates (Add-on)
-- Schema: finance_plus
-- EU-extensible tax system with basis points
-- Also adds tax_* columns + FKs to finance core tables
-- =====================================================

-- Create finance_plus schema
CREATE SCHEMA IF NOT EXISTS finance_plus;
GRANT USAGE ON SCHEMA finance_plus TO anon, authenticated, service_role;

-- Default privileges for future tables in finance_plus schema
ALTER DEFAULT PRIVILEGES IN SCHEMA finance_plus GRANT SELECT ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA finance_plus GRANT INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 1) Tax Profiles (e.g. "DE Standard", "CH MWST")
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.tax_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code text NOT NULL REFERENCES core.countries(code),

  name text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE finance_plus.tax_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tax_profiles_read ON finance_plus.tax_profiles;
CREATE POLICY tax_profiles_read ON finance_plus.tax_profiles
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS tax_profiles_write ON finance_plus.tax_profiles;
CREATE POLICY tax_profiles_write ON finance_plus.tax_profiles
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.tax_profiles TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Tax Rates (basis points: 1900 = 19.00%)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.tax_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  tax_profile_id uuid NOT NULL REFERENCES finance_plus.tax_profiles(id) ON DELETE CASCADE,

  code text NOT NULL,                  -- e.g. "STANDARD", "REDUCED", "ZERO"
  label text NOT NULL,                 -- e.g. "19%", "7%", "0%"
  rate_bp int NOT NULL,                -- basis points: 1900 = 19.00%
  is_active boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE finance_plus.tax_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tax_rates_read ON finance_plus.tax_rates;
CREATE POLICY tax_rates_read ON finance_plus.tax_rates
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS tax_rates_write ON finance_plus.tax_rates;
CREATE POLICY tax_rates_write ON finance_plus.tax_rates
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.tax_rates TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Add tax columns to finance core tables
--    (Core stays slim without Plus; Plus adds columns + FKs)
-- ─────────────────────────────────────────────────────

-- Offers: add tax_profile_id
ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS tax_profile_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'offers_tax_profile_id_fk'
      AND table_schema = 'finance' AND table_name = 'offers'
  ) THEN
    ALTER TABLE finance.offers
      ADD CONSTRAINT offers_tax_profile_id_fk
      FOREIGN KEY (tax_profile_id) REFERENCES finance_plus.tax_profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Orders: add tax_profile_id
ALTER TABLE finance.orders
  ADD COLUMN IF NOT EXISTS tax_profile_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'orders_tax_profile_id_fk'
      AND table_schema = 'finance' AND table_name = 'orders'
  ) THEN
    ALTER TABLE finance.orders
      ADD CONSTRAINT orders_tax_profile_id_fk
      FOREIGN KEY (tax_profile_id) REFERENCES finance_plus.tax_profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Invoices: add tax_profile_id
ALTER TABLE finance.invoices
  ADD COLUMN IF NOT EXISTS tax_profile_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'invoices_tax_profile_id_fk'
      AND table_schema = 'finance' AND table_name = 'invoices'
  ) THEN
    ALTER TABLE finance.invoices
      ADD CONSTRAINT invoices_tax_profile_id_fk
      FOREIGN KEY (tax_profile_id) REFERENCES finance_plus.tax_profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Offer items: add tax_rate_id
ALTER TABLE finance.offer_items
  ADD COLUMN IF NOT EXISTS tax_rate_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'offer_items_tax_rate_id_fk'
      AND table_schema = 'finance' AND table_name = 'offer_items'
  ) THEN
    ALTER TABLE finance.offer_items
      ADD CONSTRAINT offer_items_tax_rate_id_fk
      FOREIGN KEY (tax_rate_id) REFERENCES finance_plus.tax_rates(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Invoice items: add tax_rate_id
ALTER TABLE finance.invoice_items
  ADD COLUMN IF NOT EXISTS tax_rate_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'invoice_items_tax_rate_id_fk'
      AND table_schema = 'finance' AND table_name = 'invoice_items'
  ) THEN
    ALTER TABLE finance.invoice_items
      ADD CONSTRAINT invoice_items_tax_rate_id_fk
      FOREIGN KEY (tax_rate_id) REFERENCES finance_plus.tax_rates(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Tenant settings: add FK for default_tax_profile_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'tenant_settings_default_tax_profile_id_fk'
      AND table_schema = 'public' AND table_name = 'tenant_settings'
  ) THEN
    ALTER TABLE public.tenant_settings
      ADD CONSTRAINT tenant_settings_default_tax_profile_id_fk
      FOREIGN KEY (default_tax_profile_id) REFERENCES finance_plus.tax_profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 4) Seed default tax profiles for DACH
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION finance_plus.seed_dach_tax_profiles()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
  v_profile_de uuid;
  v_profile_at uuid;
  v_profile_ch uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RETURN; END IF;

  -- Deutschland
  INSERT INTO finance_plus.tax_profiles (tenant_id, country_code, name, is_default)
  SELECT v_tenant_id, 'DE', 'Deutschland Standard', true
  WHERE NOT EXISTS (
    SELECT 1 FROM finance_plus.tax_profiles
    WHERE tenant_id = v_tenant_id AND country_code = 'DE' AND is_default = true
  )
  RETURNING id INTO v_profile_de;

  IF v_profile_de IS NOT NULL THEN
    INSERT INTO finance_plus.tax_rates (tenant_id, tax_profile_id, code, label, rate_bp) VALUES
      (v_tenant_id, v_profile_de, 'STANDARD', '19%', 1900),
      (v_tenant_id, v_profile_de, 'REDUCED', '7%', 700),
      (v_tenant_id, v_profile_de, 'ZERO', '0%', 0)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Oesterreich
  INSERT INTO finance_plus.tax_profiles (tenant_id, country_code, name, is_default)
  SELECT v_tenant_id, 'AT', 'Österreich Standard', false
  WHERE NOT EXISTS (
    SELECT 1 FROM finance_plus.tax_profiles
    WHERE tenant_id = v_tenant_id AND country_code = 'AT'
  )
  RETURNING id INTO v_profile_at;

  IF v_profile_at IS NOT NULL THEN
    INSERT INTO finance_plus.tax_rates (tenant_id, tax_profile_id, code, label, rate_bp) VALUES
      (v_tenant_id, v_profile_at, 'STANDARD', '20%', 2000),
      (v_tenant_id, v_profile_at, 'REDUCED_13', '13%', 1300),
      (v_tenant_id, v_profile_at, 'REDUCED_10', '10%', 1000),
      (v_tenant_id, v_profile_at, 'ZERO', '0%', 0)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Schweiz
  INSERT INTO finance_plus.tax_profiles (tenant_id, country_code, name, is_default)
  SELECT v_tenant_id, 'CH', 'Schweiz MWST', false
  WHERE NOT EXISTS (
    SELECT 1 FROM finance_plus.tax_profiles
    WHERE tenant_id = v_tenant_id AND country_code = 'CH'
  )
  RETURNING id INTO v_profile_ch;

  IF v_profile_ch IS NOT NULL THEN
    INSERT INTO finance_plus.tax_rates (tenant_id, tax_profile_id, code, label, rate_bp) VALUES
      (v_tenant_id, v_profile_ch, 'STANDARD', '8.1%', 810),
      (v_tenant_id, v_profile_ch, 'REDUCED', '2.6%', 260),
      (v_tenant_id, v_profile_ch, 'SPECIAL', '3.8%', 380),
      (v_tenant_id, v_profile_ch, 'ZERO', '0%', 0)
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION finance_plus.seed_dach_tax_profiles() TO authenticated;
