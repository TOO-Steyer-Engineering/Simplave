-- =====================================================
-- LEGAL CORE: Content Pack Readmodels
-- Module: legal_p13_jurisdiction_content_pack_completion_legal_ops
-- Spec: easy_erp_p1_3_jurisdiction_content_pack_completion_legal_ops_cursor_spec.json
-- =====================================================

-- View: legal_content_pack_completeness_v
-- Vollständigkeitsstatus je Jurisdiction und Dokumenttyp (Readmodel für Resolver)
CREATE OR REPLACE VIEW legal.legal_content_pack_completeness_v AS
SELECT
  ld.jurisdiction_code,
  ld.document_kind::text AS document_kind,
  ldv.id AS current_version_id,
  ldv.status::text AS version_status,
  ldv.contains_placeholder_content,
  (SELECT count(*) FROM legal.legal_content_pack_requirements r
   WHERE r.jurisdiction_code = ld.jurisdiction_code
   AND r.document_kind::text = ld.document_kind::text
   AND r.requirement_level = 'required') AS required_sections_total
FROM legal.legal_documents ld
LEFT JOIN legal.legal_document_versions ldv ON ldv.legal_document_id = ld.id AND ldv.is_current
WHERE ld.is_active = true;

GRANT SELECT ON legal.legal_content_pack_completeness_v TO authenticated, service_role;

-- View: legal_glossary_completeness_v
-- Glossar-Vollständigkeit je Jurisdiction (Readmodel)
CREATE OR REPLACE VIEW legal.legal_glossary_completeness_v AS
SELECT
  ge.jurisdiction_code,
  count(*) FILTER (WHERE ge.is_required AND ge.status = 'published') AS required_published_count,
  count(*) FILTER (WHERE ge.is_required) AS required_total_count
FROM legal.legal_glossary_entries ge
GROUP BY ge.jurisdiction_code;

GRANT SELECT ON legal.legal_glossary_completeness_v TO authenticated, service_role;

-- View: legal_ops_dashboard_v
-- Aggregiertes Admin-Dashboard (Completeness, Fallbacks, Missing Docs)
CREATE OR REPLACE VIEW legal.legal_ops_dashboard_v AS
SELECT
  lcp.jurisdiction_code,
  lcp.pack_status,
  lcp.pack_version_label,
  lcp.last_reviewed_at,
  (SELECT count(*) FROM legal.third_party_notices tpn WHERE tpn.is_active = true) AS active_notices_count
FROM legal.legal_content_packs lcp;

GRANT SELECT ON legal.legal_ops_dashboard_v TO authenticated, service_role;
