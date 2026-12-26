-- =====================================================
-- LEGAL CORE: Residual Risk Register
-- Module: legal_p17_final_jurisdiction_content_assembly_signoff_handover
-- Spec: easy_erp_p1_7_final_jurisdiction_content_assembly_signoff_handover_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_residual_risks
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_residual_risks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text,
  locale text,
  section_key text,
  glossary_term_key text,
  risk_category text NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'open',
  title text NOT NULL,
  description text,
  mitigation_note text,
  owner_user_id uuid,
  needs_external_legal_review boolean NOT NULL DEFAULT true,
  created_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_residual_risks_jur ON legal.legal_residual_risks(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_residual_risks_status ON legal.legal_residual_risks(status);
CREATE INDEX IF NOT EXISTS idx_legal_residual_risks_severity ON legal.legal_residual_risks(severity);

ALTER TABLE legal.legal_residual_risks ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_residual_risks_authenticated_select ON legal.legal_residual_risks
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_residual_risks_authenticated_insert ON legal.legal_residual_risks
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_residual_risks_authenticated_update ON legal.legal_residual_risks
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_residual_risks_service_role_all ON legal.legal_residual_risks
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_residual_risks TO authenticated;
GRANT ALL ON legal.legal_residual_risks TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) View
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_residual_risk_dashboard_v AS
SELECT
  lrr.id,
  lrr.jurisdiction_code,
  lrr.document_kind,
  lrr.locale,
  lrr.section_key,
  lrr.glossary_term_key,
  lrr.risk_category,
  lrr.severity,
  lrr.status,
  lrr.title,
  lrr.needs_external_legal_review,
  lrr.mitigation_note,
  lrr.owner_user_id,
  lrr.created_at
FROM legal.legal_residual_risks lrr;

GRANT SELECT ON legal.legal_residual_risk_dashboard_v TO authenticated, service_role;
