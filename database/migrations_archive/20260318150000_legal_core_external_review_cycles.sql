-- =====================================================
-- LEGAL CORE: External Review Cycles
-- Module: legal_p18_external_review_feedback_resolution
-- Spec: easy_erp_p1_8_external_legal_review_workflow_counsel_feedback_post_review_resolution_cursor_spec.json
-- =====================================================

CREATE TABLE IF NOT EXISTS legal.legal_external_review_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  cycle_label text NOT NULL,
  cycle_status text NOT NULL DEFAULT 'draft',
  external_counsel_name text,
  external_counsel_firm text,
  handover_snapshot_id uuid,
  started_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_external_review_cycles_jur ON legal.legal_external_review_cycles(jurisdiction_code);

ALTER TABLE legal.legal_external_review_cycles ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_external_review_cycles_authenticated_select ON legal.legal_external_review_cycles FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_external_review_cycles_authenticated_insert ON legal.legal_external_review_cycles FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_external_review_cycles_authenticated_update ON legal.legal_external_review_cycles FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_external_review_cycles_service_role_all ON legal.legal_external_review_cycles FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_external_review_cycles TO authenticated;
GRANT ALL ON legal.legal_external_review_cycles TO service_role;

CREATE OR REPLACE VIEW legal.legal_external_review_dashboard_v AS
SELECT lerc.id, lerc.jurisdiction_code, lerc.cycle_label, lerc.cycle_status, lerc.external_counsel_name, lerc.external_counsel_firm, lerc.handover_snapshot_id, lerc.started_at, lerc.completed_at
FROM legal.legal_external_review_cycles lerc;

GRANT SELECT ON legal.legal_external_review_dashboard_v TO authenticated, service_role;
