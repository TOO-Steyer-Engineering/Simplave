-- =====================================================
-- LEGAL CORE: Sign-off & Handover
-- Module: legal_p17_final_jurisdiction_content_assembly_signoff_handover
-- Spec: easy_erp_p1_7_final_jurisdiction_content_assembly_signoff_handover_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_jurisdiction_signoffs
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_jurisdiction_signoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  signoff_role text NOT NULL,
  signoff_status text NOT NULL DEFAULT 'pending',
  signed_off_by uuid,
  signed_off_at timestamptz,
  signoff_note text,
  freeze_snapshot_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_jurisdiction_signoffs UNIQUE (jurisdiction_code, signoff_role)
);

CREATE INDEX IF NOT EXISTS idx_legal_jurisdiction_signoffs_jur ON legal.legal_jurisdiction_signoffs(jurisdiction_code);

ALTER TABLE legal.legal_jurisdiction_signoffs ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_jurisdiction_signoffs_authenticated_select ON legal.legal_jurisdiction_signoffs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_jurisdiction_signoffs_authenticated_insert ON legal.legal_jurisdiction_signoffs
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_jurisdiction_signoffs_authenticated_update ON legal.legal_jurisdiction_signoffs
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_jurisdiction_signoffs_service_role_all ON legal.legal_jurisdiction_signoffs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_jurisdiction_signoffs TO authenticated;
GRANT ALL ON legal.legal_jurisdiction_signoffs TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_jurisdiction_handover
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_jurisdiction_handover (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL UNIQUE,
  handover_status text NOT NULL DEFAULT 'not_ready',
  handover_ready_at timestamptz,
  handed_over_at timestamptz,
  latest_handover_snapshot_id uuid,
  notes text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_jurisdiction_handover_jur ON legal.legal_jurisdiction_handover(jurisdiction_code);

ALTER TABLE legal.legal_jurisdiction_handover ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_jurisdiction_handover_authenticated_select ON legal.legal_jurisdiction_handover
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_jurisdiction_handover_authenticated_insert ON legal.legal_jurisdiction_handover
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_jurisdiction_handover_authenticated_update ON legal.legal_jurisdiction_handover
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_jurisdiction_handover_service_role_all ON legal.legal_jurisdiction_handover
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_jurisdiction_handover TO authenticated;
GRANT ALL ON legal.legal_jurisdiction_handover TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) legal_handover_snapshots
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_handover_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  snapshot_label text NOT NULL,
  snapshot_payload jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_legal_handover_snapshots_jur ON legal.legal_handover_snapshots(jurisdiction_code);

ALTER TABLE legal.legal_handover_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_handover_snapshots_authenticated_select ON legal.legal_handover_snapshots
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_handover_snapshots_authenticated_insert ON legal.legal_handover_snapshots
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_handover_snapshots_service_role_all ON legal.legal_handover_snapshots
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON legal.legal_handover_snapshots TO authenticated;
GRANT ALL ON legal.legal_handover_snapshots TO service_role;

-- ─────────────────────────────────────────────────────
-- 4) Views
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE VIEW legal.legal_signoff_dashboard_v AS
SELECT
  ljs.jurisdiction_code,
  ljs.signoff_role,
  ljs.signoff_status,
  ljs.signed_off_by,
  ljs.signed_off_at,
  ljs.freeze_snapshot_id
FROM legal.legal_jurisdiction_signoffs ljs;

GRANT SELECT ON legal.legal_signoff_dashboard_v TO authenticated, service_role;

CREATE OR REPLACE VIEW legal.legal_handover_dashboard_v AS
SELECT
  ljh.jurisdiction_code,
  ljh.handover_status,
  ljh.latest_handover_snapshot_id,
  ljh.handover_ready_at,
  ljh.handed_over_at
FROM legal.legal_jurisdiction_handover ljh;

GRANT SELECT ON legal.legal_handover_dashboard_v TO authenticated, service_role;
