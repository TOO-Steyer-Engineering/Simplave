-- =====================================================
-- LEGAL CORE: Release Control & Snapshots
-- Module: legal_p19_review_closure_decision_logging_release_control
-- Spec: easy_erp_p1_9_legal_review_closure_decision_logging_production_release_control_cursor_spec.json
-- =====================================================

CREATE TABLE IF NOT EXISTS legal.legal_release_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  snapshot_label text NOT NULL,
  snapshot_payload jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_legal_release_snapshots_jur ON legal.legal_release_snapshots(jurisdiction_code);

ALTER TABLE legal.legal_release_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_release_snapshots_authenticated_select ON legal.legal_release_snapshots FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_release_snapshots_authenticated_insert ON legal.legal_release_snapshots FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_release_snapshots_authenticated_update ON legal.legal_release_snapshots FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_release_snapshots_service_role_all ON legal.legal_release_snapshots FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_release_snapshots TO authenticated;
GRANT ALL ON legal.legal_release_snapshots TO service_role;

CREATE TABLE IF NOT EXISTS legal.legal_jurisdiction_release_control (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL UNIQUE,
  release_status text NOT NULL DEFAULT 'not_releasable',
  release_ready_at timestamptz,
  released_at timestamptz,
  latest_release_snapshot_id uuid,
  release_note text,
  release_approved_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_jurisdiction_release_control_jur ON legal.legal_jurisdiction_release_control(jurisdiction_code);

ALTER TABLE legal.legal_jurisdiction_release_control ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_jurisdiction_release_control_authenticated_select ON legal.legal_jurisdiction_release_control FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_jurisdiction_release_control_authenticated_insert ON legal.legal_jurisdiction_release_control FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_jurisdiction_release_control_authenticated_update ON legal.legal_jurisdiction_release_control FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_jurisdiction_release_control_service_role_all ON legal.legal_jurisdiction_release_control FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_jurisdiction_release_control TO authenticated;
GRANT ALL ON legal.legal_jurisdiction_release_control TO service_role;

ALTER TABLE legal.legal_jurisdiction_release_control
  ADD CONSTRAINT fk_legal_release_control_snapshot
  FOREIGN KEY (latest_release_snapshot_id) REFERENCES legal.legal_release_snapshots(id) ON DELETE SET NULL;

ALTER TABLE legal.legal_decision_log
  ADD CONSTRAINT fk_legal_decision_log_release_snapshot
  FOREIGN KEY (linked_release_snapshot_id) REFERENCES legal.legal_release_snapshots(id) ON DELETE SET NULL;

CREATE OR REPLACE VIEW legal.legal_release_control_dashboard_v AS
SELECT ljrc.id, ljrc.jurisdiction_code, ljrc.release_status, ljrc.latest_release_snapshot_id, ljrc.released_at, ljrc.release_approved_by
FROM legal.legal_jurisdiction_release_control ljrc;

GRANT SELECT ON legal.legal_release_control_dashboard_v TO authenticated, service_role;
