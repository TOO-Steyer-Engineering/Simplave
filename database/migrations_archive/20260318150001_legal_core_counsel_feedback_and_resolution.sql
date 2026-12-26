-- =====================================================
-- LEGAL CORE: Counsel Feedback & Post-Review Revisions
-- Module: legal_p18_external_review_feedback_resolution
-- Spec: easy_erp_p1_8_external_legal_review_workflow_counsel_feedback_post_review_resolution_cursor_spec.json
-- =====================================================

CREATE TABLE IF NOT EXISTS legal.legal_counsel_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  review_cycle_id uuid NOT NULL REFERENCES legal.legal_external_review_cycles(id) ON DELETE CASCADE,
  document_kind text,
  locale text,
  section_key text,
  glossary_term_key text,
  feedback_type text NOT NULL,
  priority text NOT NULL DEFAULT 'medium',
  severity text NOT NULL DEFAULT 'warning',
  title text NOT NULL,
  recommendation text,
  requires_change boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'open',
  resolution_note text,
  linked_open_issue_id uuid,
  linked_residual_risk_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_legal_counsel_feedback_jur ON legal.legal_counsel_feedback(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_counsel_feedback_cycle ON legal.legal_counsel_feedback(review_cycle_id);
CREATE INDEX IF NOT EXISTS idx_legal_counsel_feedback_status ON legal.legal_counsel_feedback(status);

ALTER TABLE legal.legal_counsel_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_counsel_feedback_authenticated_select ON legal.legal_counsel_feedback FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_counsel_feedback_authenticated_insert ON legal.legal_counsel_feedback FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_counsel_feedback_authenticated_update ON legal.legal_counsel_feedback FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_counsel_feedback_service_role_all ON legal.legal_counsel_feedback FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_counsel_feedback TO authenticated;
GRANT ALL ON legal.legal_counsel_feedback TO service_role;

CREATE TABLE IF NOT EXISTS legal.legal_post_review_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  review_cycle_id uuid NOT NULL REFERENCES legal.legal_external_review_cycles(id) ON DELETE CASCADE,
  revision_label text NOT NULL,
  freeze_snapshot_id uuid,
  handover_snapshot_id uuid,
  revision_status text NOT NULL DEFAULT 'drafting',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_legal_post_review_revisions_jur ON legal.legal_post_review_revisions(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_post_review_revisions_cycle ON legal.legal_post_review_revisions(review_cycle_id);

ALTER TABLE legal.legal_post_review_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_post_review_revisions_authenticated_select ON legal.legal_post_review_revisions FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_post_review_revisions_authenticated_insert ON legal.legal_post_review_revisions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_post_review_revisions_authenticated_update ON legal.legal_post_review_revisions FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_post_review_revisions_service_role_all ON legal.legal_post_review_revisions FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_post_review_revisions TO authenticated;
GRANT ALL ON legal.legal_post_review_revisions TO service_role;

CREATE OR REPLACE VIEW legal.legal_counsel_feedback_dashboard_v AS
SELECT lcf.id, lcf.jurisdiction_code, lcf.review_cycle_id, lcf.document_kind, lcf.feedback_type, lcf.priority, lcf.severity, lcf.status, lcf.requires_change, lcf.title
FROM legal.legal_counsel_feedback lcf;

GRANT SELECT ON legal.legal_counsel_feedback_dashboard_v TO authenticated, service_role;

CREATE OR REPLACE VIEW legal.legal_post_review_revision_dashboard_v AS
SELECT lprr.id, lprr.jurisdiction_code, lprr.review_cycle_id, lprr.revision_label, lprr.revision_status, lprr.freeze_snapshot_id, lprr.handover_snapshot_id
FROM legal.legal_post_review_revisions lprr;

GRANT SELECT ON legal.legal_post_review_revision_dashboard_v TO authenticated, service_role;
