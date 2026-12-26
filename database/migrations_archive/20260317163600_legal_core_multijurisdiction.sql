-- =====================================================
-- LEGAL CORE: Multi-Jurisdiction – Jurisdictions, Requirements, Glossary, Tenant Profiles
-- Module: legal_multijurisdiction_hardening
-- Spec: easy_erp_p1_multijurisdiction_legal_profiles_cursor_spec.json
-- =====================================================

-- document_kind lookup (for requirements, templates)
CREATE TYPE legal.document_kind AS ENUM (
  'about',
  'legal_notice',
  'privacy_notice',
  'terms',
  'licenses',
  'accessibility',
  'security'
);
GRANT USAGE ON TYPE legal.document_kind TO anon, authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 1) legal_jurisdictions – Unterstützte Rechtsprofile/Länder
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_jurisdictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  default_locale text NOT NULL,
  available_locales jsonb NOT NULL,
  display_name jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_jurisdictions_code ON legal.legal_jurisdictions(code);
CREATE INDEX IF NOT EXISTS idx_legal_jurisdictions_sort ON legal.legal_jurisdictions(sort_order);

ALTER TABLE legal.legal_jurisdictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_jurisdictions_anon_select ON legal.legal_jurisdictions
  FOR SELECT TO anon USING (is_active);
CREATE POLICY legal_jurisdictions_authenticated_select ON legal.legal_jurisdictions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_jurisdictions_service_role_all ON legal.legal_jurisdictions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_jurisdictions TO anon, authenticated;
GRANT ALL ON legal.legal_jurisdictions TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_jurisdiction_requirements – Pflichtfelder, Labels, Validierungsregeln
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_jurisdiction_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind legal.document_kind NOT NULL,
  requirement_key text NOT NULL,
  requirement_value jsonb NOT NULL,
  sort_order integer NOT NULL DEFAULT 100,
  CONSTRAINT uq_legal_jurisdiction_requirements UNIQUE (jurisdiction_code, document_kind, requirement_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_jurisdiction_requirements_jur ON legal.legal_jurisdiction_requirements(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_jurisdiction_requirements_kind ON legal.legal_jurisdiction_requirements(document_kind);

ALTER TABLE legal.legal_jurisdiction_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_jurisdiction_requirements_anon_select ON legal.legal_jurisdiction_requirements
  FOR SELECT TO anon USING (true);
CREATE POLICY legal_jurisdiction_requirements_authenticated_select ON legal.legal_jurisdiction_requirements
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_jurisdiction_requirements_service_role_all ON legal.legal_jurisdiction_requirements
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_jurisdiction_requirements TO anon, authenticated;
GRANT ALL ON legal.legal_jurisdiction_requirements TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) legal_glossary_entries – Jurisdiction-spezifische juristische Labels
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_glossary_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  locale text NOT NULL,
  glossary_key text NOT NULL,
  label text NOT NULL,
  description text,
  CONSTRAINT uq_legal_glossary_entries UNIQUE (jurisdiction_code, locale, glossary_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_glossary_jur_loc ON legal.legal_glossary_entries(jurisdiction_code, locale);

ALTER TABLE legal.legal_glossary_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_glossary_entries_anon_select ON legal.legal_glossary_entries
  FOR SELECT TO anon USING (true);
CREATE POLICY legal_glossary_entries_authenticated_select ON legal.legal_glossary_entries
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_glossary_entries_service_role_all ON legal.legal_glossary_entries
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_glossary_entries TO anon, authenticated;
GRANT ALL ON legal.legal_glossary_entries TO service_role;

-- ─────────────────────────────────────────────────────
-- 4) tenant_legal_profiles – Mandantenweite Auswahl des primären Rechtsprofils
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.tenant_legal_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL,
  override_locale_mapping jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_profiles_tenant ON legal.tenant_legal_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_profiles_jurisdiction ON legal.tenant_legal_profiles(jurisdiction_code);

ALTER TABLE legal.tenant_legal_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_legal_profiles_authenticated_select ON legal.tenant_legal_profiles
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
      UNION
      SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    )
    OR EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.roles r ON r.id = ur.role_id WHERE ur.user_id = auth.uid() AND r.name IN ('admin', 'it_admin'))
  );
CREATE POLICY tenant_legal_profiles_service_role_all ON legal.tenant_legal_profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.tenant_legal_profiles TO authenticated;
GRANT ALL ON legal.tenant_legal_profiles TO service_role;
