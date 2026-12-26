-- =====================================================
-- LEGAL CORE: Section Production & Internal QA
-- Module: legal_p16_text_production_internal_qa_pre_legal_freeze
-- Spec: easy_erp_p1_6_jurisdiction_text_production_internal_qa_pre_legal_freeze_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_document_sections – neue Spalten
-- ─────────────────────────────────────────────────────
ALTER TABLE legal.legal_document_sections
  ADD COLUMN IF NOT EXISTS production_status text NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS qa_status text NOT NULL DEFAULT 'not_reviewed',
  ADD COLUMN IF NOT EXISTS owner_user_id uuid,
  ADD COLUMN IF NOT EXISTS qa_checked_by uuid,
  ADD COLUMN IF NOT EXISTS qa_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS qa_note text;

-- ─────────────────────────────────────────────────────
-- 2) legal_document_versions – neue Spalten
-- ─────────────────────────────────────────────────────
ALTER TABLE legal.legal_document_versions
  ADD COLUMN IF NOT EXISTS internal_qa_status text NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS internal_qa_checked_by uuid,
  ADD COLUMN IF NOT EXISTS internal_qa_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS pre_legal_freeze_ready boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pre_legal_freeze_checked_at timestamptz;

-- ─────────────────────────────────────────────────────
-- 3) legal_internal_qa_checks – QA-Checklist-Definitionen
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_internal_qa_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  check_key text NOT NULL,
  label jsonb NOT NULL,
  severity text NOT NULL DEFAULT 'warning',
  sort_order integer NOT NULL DEFAULT 100,
  CONSTRAINT uq_legal_internal_qa_checks UNIQUE (jurisdiction_code, document_kind, check_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_internal_qa_checks_jur ON legal.legal_internal_qa_checks(jurisdiction_code);

ALTER TABLE legal.legal_internal_qa_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_internal_qa_checks_authenticated_select ON legal.legal_internal_qa_checks
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_internal_qa_checks_service_role_all ON legal.legal_internal_qa_checks
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_internal_qa_checks TO authenticated;
GRANT ALL ON legal.legal_internal_qa_checks TO service_role;
