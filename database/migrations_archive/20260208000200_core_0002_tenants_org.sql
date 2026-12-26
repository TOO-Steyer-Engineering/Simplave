-- =====================================================
-- CORE 0002: Tenant Extensions & Sites (Organisation)
-- Extends existing public.tenants + public.tenant_settings
-- Creates core.sites for multi-location support
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Extend public.tenants with finance-relevant columns
-- ─────────────────────────────────────────────────────
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS vat_id text,
  ADD COLUMN IF NOT EXISTS tax_number text,
  ADD COLUMN IF NOT EXISTS default_currency_code text DEFAULT 'EUR',
  ADD COLUMN IF NOT EXISTS default_language_code text DEFAULT 'de-AT';

-- Add FK constraints (safe: only if column exists, ignore if constraint exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'tenants_default_currency_code_fk'
      AND table_schema = 'public' AND table_name = 'tenants'
  ) THEN
    ALTER TABLE public.tenants
      ADD CONSTRAINT tenants_default_currency_code_fk
      FOREIGN KEY (default_currency_code) REFERENCES core.currencies(code);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'tenants_default_language_code_fk'
      AND table_schema = 'public' AND table_name = 'tenants'
  ) THEN
    ALTER TABLE public.tenants
      ADD CONSTRAINT tenants_default_language_code_fk
      FOREIGN KEY (default_language_code) REFERENCES core.languages(code);
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- 2) Extend public.tenant_settings with finance-relevant columns
-- ─────────────────────────────────────────────────────
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS invoice_sender_email text,
  ADD COLUMN IF NOT EXISTS logo_file_id uuid,          -- FK set later when core.files exists
  ADD COLUMN IF NOT EXISTS pdf_header_config jsonb,
  ADD COLUMN IF NOT EXISTS pdf_footer_config jsonb,
  ADD COLUMN IF NOT EXISTS default_payment_terms text,
  ADD COLUMN IF NOT EXISTS default_tax_profile_id uuid; -- FK set in finance_plus migration

-- ─────────────────────────────────────────────────────
-- 3) core.sites (Standorte)
--    Enables location-specific number sequences later
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,                    -- Short code, e.g. "BER", "WIE", "ZRH"
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sites_tenant_code
  ON core.sites(tenant_id, code);

ALTER TABLE core.sites ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────────────────
-- 4) Finance-specific role check helper (MUST come before policies that use it)
--    Allowed: admin, gf, office, finance
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_finance_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND r.tenant_id = public.current_tenant_id()
      AND r.name IN ('admin', 'gf', 'office', 'finance')
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_finance_role() TO authenticated;

-- Tenant isolation: read
DROP POLICY IF EXISTS sites_tenant_read ON core.sites;
CREATE POLICY sites_tenant_read ON core.sites
  FOR SELECT
  TO authenticated
  USING (tenant_id = public.current_tenant_id());

-- Finance-role write access
DROP POLICY IF EXISTS sites_finance_write ON core.sites;
CREATE POLICY sites_finance_write ON core.sites
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.sites TO authenticated;

-- ─────────────────────────────────────────────────────
-- 5) Finance+ module check helper
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_finance_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT public.has_module('finance_plus');
$$;

GRANT EXECUTE ON FUNCTION public.has_finance_plus() TO authenticated;

-- ─────────────────────────────────────────────────────
-- 6) Seed "finance" and "gf" roles per tenant
--    (idempotent: only inserts if not exists)
-- ─────────────────────────────────────────────────────
INSERT INTO public.roles (tenant_id, name, is_system)
SELECT t.id, 'finance', true
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.roles r
  WHERE r.tenant_id = t.id AND r.name = 'finance'
)
ON CONFLICT DO NOTHING;

INSERT INTO public.roles (tenant_id, name, is_system)
SELECT t.id, 'gf', true
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.roles r
  WHERE r.tenant_id = t.id AND r.name = 'gf'
)
ON CONFLICT DO NOTHING;
