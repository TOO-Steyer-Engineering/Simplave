-- P2.8: Review Workflow, Acknowledgement Campaigns & Exception Handling
-- Spec: p2_8_review_workflow_acknowledgement_campaigns_exception_handling
--
-- Review-Daten logisch von Snapshot-Nachweisen getrennt.
-- Exceptions und Follow-up tenant-sicher, auditierbar.

-- Snapshot Review Workflow (1:1 pro Snapshot, logisch getrennt vom Payload)
CREATE TABLE IF NOT EXISTS legal.legal_snapshot_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id uuid NOT NULL REFERENCES legal.legal_compliance_evidence_snapshots(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  review_status text NOT NULL DEFAULT 'open',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  review_decision text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (snapshot_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_snapshot_reviews_tenant
  ON legal.legal_snapshot_reviews(tenant_id, review_status);
CREATE INDEX IF NOT EXISTS idx_legal_snapshot_reviews_snapshot
  ON legal.legal_snapshot_reviews(snapshot_id);

ALTER TABLE legal.legal_snapshot_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_snapshot_reviews_authenticated_select ON legal.legal_snapshot_reviews
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_snapshot_reviews_authenticated_insert ON legal.legal_snapshot_reviews
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_snapshot_reviews_authenticated_update ON legal.legal_snapshot_reviews
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY legal_snapshot_reviews_service_role_all ON legal.legal_snapshot_reviews
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_snapshot_reviews TO authenticated;
GRANT ALL ON legal.legal_snapshot_reviews TO service_role;

COMMENT ON COLUMN legal.legal_snapshot_reviews.review_status IS 'open | reviewed | confirmed | escalated';
COMMENT ON TABLE legal.legal_snapshot_reviews IS 'P2.8: Admin-Review-Entscheidungen pro Snapshot, getrennt vom Nachweis-Payload';

-- Review Audit Trail (Statuswechsel nachvollziehbar)
CREATE TABLE IF NOT EXISTS legal.legal_snapshot_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_review_id uuid NOT NULL REFERENCES legal.legal_snapshot_reviews(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  performed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  note text
);

CREATE INDEX IF NOT EXISTS idx_legal_snapshot_review_events_review
  ON legal.legal_snapshot_review_events(snapshot_review_id, performed_at DESC);

ALTER TABLE legal.legal_snapshot_review_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_snapshot_review_events_authenticated_select ON legal.legal_snapshot_review_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_snapshot_review_events_authenticated_insert ON legal.legal_snapshot_review_events
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_snapshot_review_events_service_role_all ON legal.legal_snapshot_review_events
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_snapshot_review_events TO authenticated;
GRANT ALL ON legal.legal_snapshot_review_events TO service_role;

-- Exception Handling (dokumentierte Sonderfälle)
CREATE TABLE IF NOT EXISTS legal.legal_compliance_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exception_type text NOT NULL,
  reason text NOT NULL,
  decided_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  decided_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  linked_snapshot_id uuid REFERENCES legal.legal_compliance_evidence_snapshots(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_exceptions_tenant
  ON legal.legal_compliance_exceptions(tenant_id, decided_at DESC);
CREATE INDEX IF NOT EXISTS idx_legal_compliance_exceptions_snapshot
  ON legal.legal_compliance_exceptions(linked_snapshot_id) WHERE linked_snapshot_id IS NOT NULL;

ALTER TABLE legal.legal_compliance_exceptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_exceptions_authenticated_select ON legal.legal_compliance_exceptions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_exceptions_authenticated_insert ON legal.legal_compliance_exceptions
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_exceptions_authenticated_update ON legal.legal_compliance_exceptions
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY legal_compliance_exceptions_service_role_all ON legal.legal_compliance_exceptions
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_compliance_exceptions TO authenticated;
GRANT ALL ON legal.legal_compliance_exceptions TO service_role;

COMMENT ON COLUMN legal.legal_compliance_exceptions.exception_type IS 'documented_special_case | business_exception | temporary_operational_state';
COMMENT ON TABLE legal.legal_compliance_exceptions IS 'P2.8: Dokumentierte Ausnahmen, semantisch getrennt von normaler Compliance-Lage';

-- Acknowledgement / Follow-up Campaigns (baut auf Reminder-/Notification-Patterns auf)
CREATE TABLE IF NOT EXISTS legal.legal_acknowledgement_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  linked_snapshot_id uuid REFERENCES legal.legal_compliance_evidence_snapshots(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  note text,
  trigger_reason text
);

CREATE INDEX IF NOT EXISTS idx_legal_acknowledgement_campaigns_tenant
  ON legal.legal_acknowledgement_campaigns(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_legal_acknowledgement_campaigns_snapshot
  ON legal.legal_acknowledgement_campaigns(linked_snapshot_id) WHERE linked_snapshot_id IS NOT NULL;

ALTER TABLE legal.legal_acknowledgement_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_acknowledgement_campaigns_authenticated_select ON legal.legal_acknowledgement_campaigns
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_acknowledgement_campaigns_authenticated_insert ON legal.legal_acknowledgement_campaigns
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_acknowledgement_campaigns_authenticated_update ON legal.legal_acknowledgement_campaigns
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY legal_acknowledgement_campaigns_service_role_all ON legal.legal_acknowledgement_campaigns
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_acknowledgement_campaigns TO authenticated;
GRANT ALL ON legal.legal_acknowledgement_campaigns TO service_role;

COMMENT ON COLUMN legal.legal_acknowledgement_campaigns.status IS 'pending | acknowledged | in_progress | resolved';
COMMENT ON TABLE legal.legal_acknowledgement_campaigns IS 'P2.8: Follow-up-/Acknowledgement-Kampagnen für problematische Compliance-Lagen';
