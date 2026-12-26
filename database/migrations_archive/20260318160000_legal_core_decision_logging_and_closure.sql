-- =====================================================
-- LEGAL CORE: Decision Logging & Counsel Closure
-- Module: legal_p19_review_closure_decision_logging_release_control
-- Spec: easy_erp_p1_9_legal_review_closure_decision_logging_production_release_control_cursor_spec.json
-- =====================================================

CREATE TABLE IF NOT EXISTS legal.legal_decision_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  decision_type text NOT NULL,
  decision_status text NOT NULL DEFAULT 'draft',
  linked_review_cycle_id uuid REFERENCES legal.legal_external_review_cycles(id) ON DELETE SET NULL,
  linked_feedback_id uuid REFERENCES legal.legal_counsel_feedback(id) ON DELETE SET NULL,
  linked_residual_risk_id uuid REFERENCES legal.legal_residual_risks(id) ON DELETE SET NULL,
  linked_open_issue_id uuid REFERENCES legal.legal_open_issues(id) ON DELETE SET NULL,
  linked_post_review_revision_id uuid REFERENCES legal.legal_post_review_revisions(id) ON DELETE SET NULL,
  linked_handover_snapshot_id uuid,
  linked_release_snapshot_id uuid,
  decision_title text NOT NULL,
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_decision_log_jur ON legal.legal_decision_log(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_decision_log_type ON legal.legal_decision_log(decision_type);
CREATE INDEX IF NOT EXISTS idx_legal_decision_log_status ON legal.legal_decision_log(decision_status);

ALTER TABLE legal.legal_decision_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_decision_log_authenticated_select ON legal.legal_decision_log FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_decision_log_authenticated_insert ON legal.legal_decision_log FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_decision_log_authenticated_update ON legal.legal_decision_log FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_decision_log_service_role_all ON legal.legal_decision_log FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_decision_log TO authenticated;
GRANT ALL ON legal.legal_decision_log TO service_role;

CREATE TABLE IF NOT EXISTS legal.legal_counsel_review_closure (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  review_cycle_id uuid NOT NULL REFERENCES legal.legal_external_review_cycles(id) ON DELETE CASCADE,
  closure_status text NOT NULL DEFAULT 'open',
  closure_note text,
  closed_by uuid,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_cycle_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_counsel_review_closure_jur ON legal.legal_counsel_review_closure(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_counsel_review_closure_cycle ON legal.legal_counsel_review_closure(review_cycle_id);

ALTER TABLE legal.legal_counsel_review_closure ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_counsel_review_closure_authenticated_select ON legal.legal_counsel_review_closure FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_counsel_review_closure_authenticated_insert ON legal.legal_counsel_review_closure FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_counsel_review_closure_authenticated_update ON legal.legal_counsel_review_closure FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_counsel_review_closure_service_role_all ON legal.legal_counsel_review_closure FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_counsel_review_closure TO authenticated;
GRANT ALL ON legal.legal_counsel_review_closure TO service_role;

CREATE TABLE IF NOT EXISTS legal.legal_release_risk_acceptance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  residual_risk_id uuid NOT NULL REFERENCES legal.legal_residual_risks(id) ON DELETE CASCADE,
  acceptance_status text NOT NULL DEFAULT 'open',
  acceptance_note text,
  accepted_by uuid,
  accepted_at timestamptz,
  blocks_release boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (residual_risk_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_release_risk_acceptance_jur ON legal.legal_release_risk_acceptance(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_release_risk_acceptance_status ON legal.legal_release_risk_acceptance(acceptance_status);

ALTER TABLE legal.legal_release_risk_acceptance ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_release_risk_acceptance_authenticated_select ON legal.legal_release_risk_acceptance FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_release_risk_acceptance_authenticated_insert ON legal.legal_release_risk_acceptance FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_release_risk_acceptance_authenticated_update ON legal.legal_release_risk_acceptance FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_release_risk_acceptance_service_role_all ON legal.legal_release_risk_acceptance FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_release_risk_acceptance TO authenticated;
GRANT ALL ON legal.legal_release_risk_acceptance TO service_role;

CREATE OR REPLACE VIEW legal.legal_decision_dashboard_v AS
SELECT ldl.id, ldl.jurisdiction_code, ldl.decision_type, ldl.decision_status, ldl.linked_review_cycle_id, ldl.linked_feedback_id, ldl.linked_residual_risk_id, ldl.decision_title, ldl.decided_by, ldl.decided_at
FROM legal.legal_decision_log ldl;

CREATE OR REPLACE VIEW legal.legal_counsel_closure_dashboard_v AS
SELECT lcrc.id, lcrc.jurisdiction_code, lcrc.review_cycle_id, lcrc.closure_status, lcrc.closed_by, lcrc.closed_at
FROM legal.legal_counsel_review_closure lcrc;

GRANT SELECT ON legal.legal_decision_dashboard_v TO authenticated, service_role;
GRANT SELECT ON legal.legal_counsel_closure_dashboard_v TO authenticated, service_role;
