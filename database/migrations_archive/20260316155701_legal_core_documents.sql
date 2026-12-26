-- =====================================================
-- LEGAL CORE: Documents, Versions, Locales, Publisher
-- Module: legal_compliance
-- Spec: easy_erp_legal_compliance_initial_cursor_spec.json
-- =====================================================

CREATE SCHEMA IF NOT EXISTS legal;
GRANT USAGE ON SCHEMA legal TO anon, authenticated, service_role;

-- Enums / lookup values
CREATE TYPE legal.document_type AS ENUM (
  'about', 'imprint', 'privacy', 'terms', 'licenses', 'accessibility', 'security'
);
CREATE TYPE legal.document_status AS ENUM (
  'draft', 'review', 'published', 'archived'
);
CREATE TYPE legal.visibility_mode AS ENUM (
  'public', 'authenticated', 'both'
);
CREATE TYPE legal.acceptance_requirement_mode AS ENUM (
  'none', 'optional_acknowledgement', 'required_once_per_version', 'required_on_login_blocking'
);
CREATE TYPE legal.acceptance_surface AS ENUM (
  'settings', 'signup', 'login_blocking', 'admin_preview', 'manual'
);

GRANT USAGE ON TYPE legal.document_type TO anon, authenticated, service_role;
GRANT USAGE ON TYPE legal.document_status TO anon, authenticated, service_role;
GRANT USAGE ON TYPE legal.visibility_mode TO anon, authenticated, service_role;
GRANT USAGE ON TYPE legal.acceptance_requirement_mode TO anon, authenticated, service_role;
GRANT USAGE ON TYPE legal.acceptance_surface TO anon, authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 1) system_publishers – Globales Hersteller-/Anbieterprofil
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.system_publishers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  legal_name text NOT NULL,
  brand_name text NOT NULL,
  legal_form text,
  street text NOT NULL,
  postal_code text NOT NULL,
  city text NOT NULL,
  country_code text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text,
  website_url text,
  managing_directors jsonb,
  commercial_register_name text,
  commercial_register_number text,
  vat_id text,
  support_email text,
  security_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_publishers_code ON legal.system_publishers(code);

ALTER TABLE legal.system_publishers ENABLE ROW LEVEL SECURITY;

-- RLS: anon + authenticated können lesen (für öffentliche About-Seite), nur service_role schreiben
CREATE POLICY system_publishers_anon_select ON legal.system_publishers
  FOR SELECT TO anon
  USING (true);

CREATE POLICY system_publishers_authenticated_select ON legal.system_publishers
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY system_publishers_service_role_all ON legal.system_publishers
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON legal.system_publishers TO anon, authenticated;
GRANT ALL ON legal.system_publishers TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_documents – Stammdatensatz pro Dokumenttyp
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type legal.document_type NOT NULL,
  slug text NOT NULL UNIQUE,
  visibility_mode legal.visibility_mode NOT NULL,
  acceptance_requirement_mode legal.acceptance_requirement_mode NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_documents_type UNIQUE (document_type)
);

CREATE INDEX IF NOT EXISTS idx_legal_documents_slug ON legal.legal_documents(slug);
CREATE INDEX IF NOT EXISTS idx_legal_documents_sort ON legal.legal_documents(sort_order);

ALTER TABLE legal.legal_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_documents_anon_select_published ON legal.legal_documents
  FOR SELECT TO anon
  USING (visibility_mode IN ('public', 'both') AND is_active);

CREATE POLICY legal_documents_authenticated_select ON legal.legal_documents
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY legal_documents_service_role_all ON legal.legal_documents
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON legal.legal_documents TO anon, authenticated;
GRANT ALL ON legal.legal_documents TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) legal_document_versions – Versionen je Dokument
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_id uuid NOT NULL REFERENCES legal.legal_documents(id) ON DELETE CASCADE,
  version_label text NOT NULL,
  status legal.document_status NOT NULL,
  effective_from date,
  published_at timestamptz,
  change_summary text,
  is_current boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_document_versions_doc ON legal.legal_document_versions(legal_document_id);
CREATE INDEX IF NOT EXISTS idx_legal_document_versions_current ON legal.legal_document_versions(legal_document_id, is_current) WHERE is_current;

ALTER TABLE legal.legal_document_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_document_versions_anon_select_current_published ON legal.legal_document_versions
  FOR SELECT TO anon
  USING (
    is_current AND status = 'published'
    AND EXISTS (
      SELECT 1 FROM legal.legal_documents ld
      WHERE ld.id = legal_document_id
      AND ld.visibility_mode IN ('public', 'both')
      AND ld.is_active
    )
  );

CREATE POLICY legal_document_versions_authenticated_select ON legal.legal_document_versions
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY legal_document_versions_service_role_all ON legal.legal_document_versions
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON legal.legal_document_versions TO anon, authenticated;
GRANT ALL ON legal.legal_document_versions TO service_role;

-- Constraint: Pro legal_document höchstens eine Version is_current=true
CREATE UNIQUE INDEX IF NOT EXISTS uq_legal_document_versions_one_current
  ON legal.legal_document_versions(legal_document_id)
  WHERE is_current;

-- ─────────────────────────────────────────────────────
-- 4) legal_document_locales – Sprachinhalte pro Version
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_document_locales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_version_id uuid NOT NULL REFERENCES legal.legal_document_versions(id) ON DELETE CASCADE,
  locale text NOT NULL,
  title text NOT NULL,
  summary text,
  content_markdown text NOT NULL,
  status legal.document_status NOT NULL,
  translated_from_locale text,
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_document_locales_version_locale UNIQUE (legal_document_version_id, locale)
);

CREATE INDEX IF NOT EXISTS idx_legal_document_locales_version ON legal.legal_document_locales(legal_document_version_id);
CREATE INDEX IF NOT EXISTS idx_legal_document_locales_locale ON legal.legal_document_locales(locale);

ALTER TABLE legal.legal_document_locales ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_document_locales_anon_select_published ON legal.legal_document_locales
  FOR SELECT TO anon
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM legal.legal_document_versions ldv
      JOIN legal.legal_documents ld ON ld.id = ldv.legal_document_id
      WHERE ldv.id = legal_document_version_id
      AND ldv.is_current AND ldv.status = 'published'
      AND ld.visibility_mode IN ('public', 'both')
      AND ld.is_active
    )
  );

CREATE POLICY legal_document_locales_authenticated_select ON legal.legal_document_locales
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY legal_document_locales_service_role_all ON legal.legal_document_locales
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON legal.legal_document_locales TO anon, authenticated;
GRANT ALL ON legal.legal_document_locales TO service_role;

-- ─────────────────────────────────────────────────────
-- 5) third_party_notices – Open-Source-/Third-Party-Komponenten
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.third_party_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_name text NOT NULL,
  package_version text,
  license_name text NOT NULL,
  copyright_notice text,
  source_url text,
  notice_text text,
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_third_party_notices_sort ON legal.third_party_notices(sort_order);

ALTER TABLE legal.third_party_notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY third_party_notices_anon_select ON legal.third_party_notices
  FOR SELECT TO anon
  USING (is_active);

CREATE POLICY third_party_notices_authenticated_select ON legal.third_party_notices
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY third_party_notices_service_role_all ON legal.third_party_notices
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON legal.third_party_notices TO anon, authenticated;
GRANT ALL ON legal.third_party_notices TO service_role;
