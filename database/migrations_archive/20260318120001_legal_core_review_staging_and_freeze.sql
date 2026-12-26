-- =====================================================
-- LEGAL CORE: Review Staging & Freeze Snapshots
-- Module: legal_p15_jurisdiction_drafting_execution_review_staging
-- Spec: easy_erp_p1_5_jurisdiction_drafting_execution_review_staging_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_review_stages – Interne Staging-Status je Jurisdiction
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_review_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL UNIQUE,
  stage_status text NOT NULL DEFAULT 'not_ready',
  ready_for_internal_review_at timestamptz,
  ready_for_legal_review_at timestamptz,
  frozen_snapshot_id uuid,
  notes text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_review_stages_jur ON legal.legal_review_stages(jurisdiction_code);

ALTER TABLE legal.legal_review_stages ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_review_stages_authenticated_select ON legal.legal_review_stages
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_review_stages_authenticated_insert ON legal.legal_review_stages
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_review_stages_authenticated_update ON legal.legal_review_stages
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_review_stages_service_role_all ON legal.legal_review_stages
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_review_stages TO authenticated;
GRANT ALL ON legal.legal_review_stages TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_review_freeze_snapshots – Eingefrorene Review-Snapshots
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_review_freeze_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  snapshot_label text NOT NULL,
  snapshot_payload jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_legal_review_freeze_snapshots_jur ON legal.legal_review_freeze_snapshots(jurisdiction_code);

ALTER TABLE legal.legal_review_freeze_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_review_freeze_snapshots_authenticated_select ON legal.legal_review_freeze_snapshots
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_review_freeze_snapshots_authenticated_insert ON legal.legal_review_freeze_snapshots
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_review_freeze_snapshots_service_role_all ON legal.legal_review_freeze_snapshots
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON legal.legal_review_freeze_snapshots TO authenticated;
GRANT ALL ON legal.legal_review_freeze_snapshots TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) View: legal_drafting_progress_matrix_v
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_drafting_progress_matrix_v AS
SELECT
  lds.jurisdiction_code,
  lds.document_kind,
  lds.locale,
  lds.drafting_status,
  lds.progress_percent,
  lds.owner_user_id,
  lds.last_worked_at,
  lds.notes
FROM legal.legal_drafting_status lds;

GRANT SELECT ON legal.legal_drafting_progress_matrix_v TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 4) View: legal_open_issues_dashboard_v
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_open_issues_dashboard_v AS
SELECT
  loi.id,
  loi.jurisdiction_code,
  loi.document_kind,
  loi.locale,
  loi.section_key,
  loi.glossary_term_key,
  loi.issue_category,
  loi.priority,
  loi.status,
  loi.title,
  loi.owner_user_id,
  loi.source_gap,
  loi.blocking_for_review,
  loi.due_at,
  loi.resolved_at
FROM legal.legal_open_issues loi;

GRANT SELECT ON legal.legal_open_issues_dashboard_v TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 5) View: legal_review_staging_dashboard_v
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_review_staging_dashboard_v AS
SELECT
  lrs.jurisdiction_code,
  lrs.stage_status,
  lrs.frozen_snapshot_id AS latest_snapshot_id,
  lrs.ready_for_internal_review_at,
  lrs.ready_for_legal_review_at
FROM legal.legal_review_stages lrs;

GRANT SELECT ON legal.legal_review_staging_dashboard_v TO authenticated, service_role;
