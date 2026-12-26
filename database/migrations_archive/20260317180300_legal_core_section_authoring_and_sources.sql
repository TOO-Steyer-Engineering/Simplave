-- =====================================================
-- LEGAL CORE: Section Authoring & Source Traceability
-- Module: legal_p14_country_specific_authoring_source_traceability
-- Spec: easy_erp_p1_4_country_specific_legal_text_authoring_source_traceability_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_document_sections – Abschnittsbasierte Authoring-Einheiten
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_document_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_version_id uuid NOT NULL REFERENCES legal.legal_document_versions(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  locale text NOT NULL,
  section_key text NOT NULL,
  section_label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 100,
  content_markdown text NOT NULL DEFAULT '',
  is_required boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'draft',
  contains_placeholder_content boolean NOT NULL DEFAULT false,
  change_summary text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_document_sections UNIQUE (legal_document_version_id, locale, section_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_document_sections_version ON legal.legal_document_sections(legal_document_version_id);
CREATE INDEX IF NOT EXISTS idx_legal_document_sections_jur_loc ON legal.legal_document_sections(jurisdiction_code, locale);

ALTER TABLE legal.legal_document_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_document_sections_authenticated_select ON legal.legal_document_sections
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_document_sections_service_role_all ON legal.legal_document_sections
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_document_sections TO authenticated;
GRANT ALL ON legal.legal_document_sections TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_source_references – Quellen-Referenzen
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_source_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  source_type text NOT NULL,
  source_title text NOT NULL,
  source_url text,
  source_jurisdiction text,
  source_authority text,
  is_primary_source boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_source_references_jur ON legal.legal_source_references(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_source_references_type ON legal.legal_source_references(source_type);

ALTER TABLE legal.legal_source_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_source_references_authenticated_select ON legal.legal_source_references
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_source_references_service_role_all ON legal.legal_source_references
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_source_references TO authenticated;
GRANT ALL ON legal.legal_source_references TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) legal_section_sources – Zuordnung Quelle <-> Dokumentabschnitt
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_section_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_document_section_id uuid NOT NULL REFERENCES legal.legal_document_sections(id) ON DELETE CASCADE,
  legal_source_reference_id uuid NOT NULL REFERENCES legal.legal_source_references(id) ON DELETE CASCADE,
  source_role text NOT NULL DEFAULT 'supporting',
  derived_from_source boolean NOT NULL DEFAULT true,
  needs_legal_review boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_section_sources UNIQUE (legal_document_section_id, legal_source_reference_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_section_sources_section ON legal.legal_section_sources(legal_document_section_id);
CREATE INDEX IF NOT EXISTS idx_legal_section_sources_ref ON legal.legal_section_sources(legal_source_reference_id);

ALTER TABLE legal.legal_section_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_section_sources_authenticated_select ON legal.legal_section_sources
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_section_sources_service_role_all ON legal.legal_section_sources
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_section_sources TO authenticated;
GRANT ALL ON legal.legal_section_sources TO service_role;

-- ─────────────────────────────────────────────────────
-- 4) legal_glossary_sources – Zuordnung Quelle <-> Glossareintrag
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_glossary_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_glossary_entry_id uuid NOT NULL REFERENCES legal.legal_glossary_entries(id) ON DELETE CASCADE,
  legal_source_reference_id uuid NOT NULL REFERENCES legal.legal_source_references(id) ON DELETE CASCADE,
  source_role text NOT NULL DEFAULT 'supporting',
  derived_from_source boolean NOT NULL DEFAULT true,
  needs_legal_review boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_glossary_sources UNIQUE (legal_glossary_entry_id, legal_source_reference_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_glossary_sources_entry ON legal.legal_glossary_sources(legal_glossary_entry_id);
CREATE INDEX IF NOT EXISTS idx_legal_glossary_sources_ref ON legal.legal_glossary_sources(legal_source_reference_id);

ALTER TABLE legal.legal_glossary_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_glossary_sources_authenticated_select ON legal.legal_glossary_sources
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_glossary_sources_service_role_all ON legal.legal_glossary_sources
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_glossary_sources TO authenticated;
GRANT ALL ON legal.legal_glossary_sources TO service_role;
