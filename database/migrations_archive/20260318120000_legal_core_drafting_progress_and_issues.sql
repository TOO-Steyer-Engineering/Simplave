-- =====================================================
-- LEGAL CORE: Drafting Progress & Open Issues
-- Module: legal_p15_jurisdiction_drafting_execution_review_staging
-- Spec: easy_erp_p1_5_jurisdiction_drafting_execution_review_staging_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_drafting_status – Fortschrittsstatus je Jurisdiction, Dokumenttyp, optional Locale
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_drafting_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  locale text,
  drafting_status text NOT NULL DEFAULT 'not_started',
  progress_percent integer NOT NULL DEFAULT 0,
  owner_user_id uuid,
  last_worked_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_legal_drafting_progress_percent CHECK (progress_percent >= 0 AND progress_percent <= 100)
);
CREATE UNIQUE INDEX uq_legal_drafting_status_with_locale ON legal.legal_drafting_status (jurisdiction_code, document_kind, locale) WHERE locale IS NOT NULL;
CREATE UNIQUE INDEX uq_legal_drafting_status_null_locale ON legal.legal_drafting_status (jurisdiction_code, document_kind) WHERE locale IS NULL;

CREATE INDEX IF NOT EXISTS idx_legal_drafting_status_jur ON legal.legal_drafting_status(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_drafting_status_doc ON legal.legal_drafting_status(document_kind);

ALTER TABLE legal.legal_drafting_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_drafting_status_authenticated_select ON legal.legal_drafting_status
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_drafting_status_authenticated_insert ON legal.legal_drafting_status
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_drafting_status_authenticated_update ON legal.legal_drafting_status
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_drafting_status_service_role_all ON legal.legal_drafting_status
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_drafting_status TO authenticated;
GRANT ALL ON legal.legal_drafting_status TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_open_issues – Offene fachliche/inhaltliche Issues
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_open_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text,
  locale text,
  section_key text,
  glossary_term_key text,
  issue_category text NOT NULL,
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'open',
  title text NOT NULL,
  description text,
  owner_user_id uuid,
  due_at timestamptz,
  source_gap boolean NOT NULL DEFAULT false,
  blocking_for_review boolean NOT NULL DEFAULT false,
  created_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_open_issues_jur ON legal.legal_open_issues(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_open_issues_status ON legal.legal_open_issues(status);
CREATE INDEX IF NOT EXISTS idx_legal_open_issues_priority ON legal.legal_open_issues(priority);
CREATE INDEX IF NOT EXISTS idx_legal_open_issues_blocking ON legal.legal_open_issues(blocking_for_review) WHERE blocking_for_review;

ALTER TABLE legal.legal_open_issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_open_issues_authenticated_select ON legal.legal_open_issues
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_open_issues_authenticated_insert ON legal.legal_open_issues
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_open_issues_authenticated_update ON legal.legal_open_issues
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_open_issues_service_role_all ON legal.legal_open_issues
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_open_issues TO authenticated;
GRANT ALL ON legal.legal_open_issues TO service_role;
