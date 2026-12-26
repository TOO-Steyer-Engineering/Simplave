-- =====================================================
-- LEGAL CORE: Consistency & Pre-Legal-Freeze
-- Module: legal_p16_text_production_internal_qa_pre_legal_freeze
-- Spec: easy_erp_p1_6_jurisdiction_text_production_internal_qa_pre_legal_freeze_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_review_stages – neue Spalten
-- ─────────────────────────────────────────────────────
ALTER TABLE legal.legal_review_stages
  ADD COLUMN IF NOT EXISTS pre_legal_freeze_status text NOT NULL DEFAULT 'not_ready',
  ADD COLUMN IF NOT EXISTS pre_legal_freeze_snapshot_id uuid,
  ADD COLUMN IF NOT EXISTS pre_legal_freeze_at timestamptz;

-- ─────────────────────────────────────────────────────
-- 2) legal_consistency_findings
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_consistency_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  finding_key text NOT NULL,
  severity text NOT NULL DEFAULT 'warning',
  status text NOT NULL DEFAULT 'open',
  message text NOT NULL,
  related_document_kinds jsonb,
  related_section_keys jsonb,
  auto_generated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_legal_consistency_findings_jur ON legal.legal_consistency_findings(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_consistency_findings_status ON legal.legal_consistency_findings(status);

ALTER TABLE legal.legal_consistency_findings ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_consistency_findings_authenticated_select ON legal.legal_consistency_findings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_consistency_findings_authenticated_insert ON legal.legal_consistency_findings
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_consistency_findings_authenticated_update ON legal.legal_consistency_findings
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_consistency_findings_service_role_all ON legal.legal_consistency_findings
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_consistency_findings TO authenticated;
GRANT ALL ON legal.legal_consistency_findings TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) Views
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_internal_qa_dashboard_v AS
SELECT
  ldv.jurisdiction_code,
  ld.document_kind,
  ldv.internal_qa_status,
  ldv.internal_qa_checked_at
FROM legal.legal_document_versions ldv
JOIN legal.legal_documents ld ON ld.id = ldv.legal_document_id
WHERE ldv.is_current AND ld.is_active;

GRANT SELECT ON legal.legal_internal_qa_dashboard_v TO authenticated, service_role;

CREATE OR REPLACE VIEW legal.legal_consistency_dashboard_v AS
SELECT
  lcf.jurisdiction_code,
  lcf.finding_key,
  lcf.severity,
  lcf.status,
  lcf.message,
  lcf.related_document_kinds,
  lcf.related_section_keys
FROM legal.legal_consistency_findings lcf;

GRANT SELECT ON legal.legal_consistency_dashboard_v TO authenticated, service_role;

CREATE OR REPLACE VIEW legal.legal_pre_legal_freeze_dashboard_v AS
SELECT
  lrs.jurisdiction_code,
  lrs.pre_legal_freeze_status,
  lrs.pre_legal_freeze_snapshot_id,
  lrs.pre_legal_freeze_at
FROM legal.legal_review_stages lrs;

GRANT SELECT ON legal.legal_pre_legal_freeze_dashboard_v TO authenticated, service_role;
