-- =====================================================
-- LEGAL CORE: Acceptance History Views
-- Module: legal_p12_authoring_acceptance_release_readiness
-- Spec: easy_erp_p1_2_legal_authoring_acceptance_release_readiness_cursor_spec.json
-- =====================================================

-- View: legal_current_acceptance_status_v
-- Pro user, jurisdiction, document_kind aktueller Acceptance-Status
CREATE OR REPLACE VIEW legal.legal_current_acceptance_status_v AS
SELECT
  ld.jurisdiction_code,
  ld.document_kind::text AS document_kind,
  ldv.id AS current_version_id,
  ldv.version_label AS current_version_label,
  lae.user_id,
  (lae.id IS NOT NULL) AS accepted,
  lae.accepted_at,
  lae.legal_document_version_id AS accepted_version_id
FROM legal.legal_documents ld
JOIN legal.legal_document_versions ldv ON ldv.legal_document_id = ld.id AND ldv.is_current AND ldv.status = 'published'
LEFT JOIN legal.legal_acceptance_events lae ON lae.legal_document_version_id = ldv.id
WHERE ld.is_active = true
  AND ld.acceptance_requirement_mode <> 'none';

GRANT SELECT ON legal.legal_current_acceptance_status_v TO authenticated, service_role;

-- View: legal_jurisdiction_release_status_v
-- Pro Jurisdiktion aggregierter Release-Status (read model für RPC/Resolver)
CREATE OR REPLACE VIEW legal.legal_jurisdiction_release_status_v AS
SELECT
  ld.jurisdiction_code,
  ld.document_kind::text AS document_kind,
  ldv.id AS current_version_id,
  ldv.status::text AS version_status,
  ldv.reviewed_at IS NOT NULL AS is_reviewed,
  ldv.contains_placeholder_content,
  ldv.change_summary IS NOT NULL AND trim(ldv.change_summary) <> '' AS has_change_summary
FROM legal.legal_documents ld
LEFT JOIN legal.legal_document_versions ldv ON ldv.legal_document_id = ld.id AND ldv.is_current
WHERE ld.is_active = true;

GRANT SELECT ON legal.legal_jurisdiction_release_status_v TO authenticated, service_role;
