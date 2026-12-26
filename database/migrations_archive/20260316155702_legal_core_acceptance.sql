-- =====================================================
-- LEGAL CORE: Acceptance Logging
-- Module: legal_compliance
-- Spec: easy_erp_legal_compliance_initial_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- legal_acceptance_events – Nachweis von Akzeptanzen je User
-- ─────────────────────────────────────────────────────
CREATE TABLE legal.legal_acceptance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tenant_id uuid,
  legal_document_version_id uuid NOT NULL REFERENCES legal.legal_document_versions(id) ON DELETE CASCADE,
  locale text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  acceptance_surface legal.acceptance_surface NOT NULL,
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_acceptance_events_user_version
  ON legal.legal_acceptance_events(user_id, legal_document_version_id);
CREATE INDEX IF NOT EXISTS idx_legal_acceptance_events_tenant_accepted
  ON legal.legal_acceptance_events(tenant_id, accepted_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_legal_acceptance_events_user_version
  ON legal.legal_acceptance_events(user_id, legal_document_version_id);

ALTER TABLE legal.legal_acceptance_events ENABLE ROW LEVEL SECURITY;

-- User sieht nur eigene Events; Admins mit Audit-Berechtigung separat (service_role)
CREATE POLICY legal_acceptance_events_own_select ON legal.legal_acceptance_events
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY legal_acceptance_events_insert_own ON legal.legal_acceptance_events
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY legal_acceptance_events_service_role_all ON legal.legal_acceptance_events
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT ON legal.legal_acceptance_events TO authenticated;
GRANT ALL ON legal.legal_acceptance_events TO service_role;
