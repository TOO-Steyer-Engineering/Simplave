-- =====================================================
-- LEGAL CORE: Terminology Review & Review Packages
-- Module: legal_p14_country_specific_authoring_source_traceability
-- Spec: easy_erp_p1_4_country_specific_legal_text_authoring_source_traceability_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_terminology_review_items – Terminologie-Review je Jurisdiction
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_terminology_review_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  term_key text NOT NULL,
  preferred_label text NOT NULL,
  alternate_labels jsonb,
  context_note text,
  status text NOT NULL DEFAULT 'draft',
  reviewed_by uuid,
  reviewed_at timestamptz,
  source_confidence text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_terminology_review_items UNIQUE (jurisdiction_code, term_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_terminology_review_jur ON legal.legal_terminology_review_items(jurisdiction_code);

ALTER TABLE legal.legal_terminology_review_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_terminology_review_authenticated_select ON legal.legal_terminology_review_items
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_terminology_review_service_role_all ON legal.legal_terminology_review_items
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_terminology_review_items TO authenticated;
GRANT ALL ON legal.legal_terminology_review_items TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) View: legal_section_completeness_v
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_section_completeness_v AS
SELECT
  lds.legal_document_version_id,
  lds.jurisdiction_code,
  lds.document_kind,
  lds.locale,
  lds.section_key,
  lds.section_label,
  lds.is_required,
  lds.status,
  lds.contains_placeholder_content,
  (SELECT count(*) FROM legal.legal_section_sources ss WHERE ss.legal_document_section_id = lds.id) AS source_count
FROM legal.legal_document_sections lds;

GRANT SELECT ON legal.legal_section_completeness_v TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 3) View: legal_source_traceability_v
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_source_traceability_v AS
SELECT
  lsr.id AS source_id,
  lsr.jurisdiction_code,
  lsr.source_type,
  lsr.source_title,
  lsr.source_url,
  lsr.is_primary_source,
  lsr.checked_at,
  (SELECT count(*) FROM legal.legal_section_sources ss WHERE ss.legal_source_reference_id = lsr.id) AS linked_sections_count,
  (SELECT count(*) FROM legal.legal_glossary_sources gs WHERE gs.legal_source_reference_id = lsr.id) AS linked_glossary_count
FROM legal.legal_source_references lsr;

GRANT SELECT ON legal.legal_source_traceability_v TO authenticated, service_role;
