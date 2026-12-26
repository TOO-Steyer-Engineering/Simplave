-- P2.9: Approval Policies, Resolution Workflow & Compliance Closure
-- Spec: p2_9_approval_policies_resolution_workflow_compliance_closure
--
-- Resolution und Closure logisch von Snapshot, Review, Exception getrennt.
-- Tenant-sicher, revisionsnah.

-- Resolution Workflow (verknüpft Review-, Exception- oder Campaign-Fälle)
CREATE TABLE IF NOT EXISTS legal.legal_compliance_resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  case_type text NOT NULL,
  case_id uuid NOT NULL,
  resolution_status text NOT NULL DEFAULT 'open',
  closed_at timestamptz,
  closed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  closure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_type, case_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_resolutions_tenant
  ON legal.legal_compliance_resolutions(tenant_id, resolution_status);
CREATE INDEX IF NOT EXISTS idx_legal_compliance_resolutions_case
  ON legal.legal_compliance_resolutions(case_type, case_id);

ALTER TABLE legal.legal_compliance_resolutions ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_resolutions_authenticated_select ON legal.legal_compliance_resolutions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_resolutions_authenticated_insert ON legal.legal_compliance_resolutions
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_resolutions_authenticated_update ON legal.legal_compliance_resolutions
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY legal_compliance_resolutions_service_role_all ON legal.legal_compliance_resolutions
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_compliance_resolutions TO authenticated;
GRANT ALL ON legal.legal_compliance_resolutions TO service_role;

COMMENT ON COLUMN legal.legal_compliance_resolutions.case_type IS 'snapshot_review | exception | campaign';
COMMENT ON COLUMN legal.legal_compliance_resolutions.resolution_status IS 'open | in_review | confirmed | exception_granted | rejected | closed';
COMMENT ON TABLE legal.legal_compliance_resolutions IS 'P2.9: Formaler Resolution-Workflow für Review-, Exception- und Campaign-Fälle';

-- Decision Audit Trail (finale Entscheidungen, Closure, Reopen)
CREATE TABLE IF NOT EXISTS legal.legal_compliance_decision_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resolution_id uuid NOT NULL REFERENCES legal.legal_compliance_resolutions(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  performed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  performed_at timestamptz NOT NULL DEFAULT now(),
  reason text
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_decision_events_resolution
  ON legal.legal_compliance_decision_events(resolution_id, performed_at DESC);

ALTER TABLE legal.legal_compliance_decision_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_decision_events_authenticated_select ON legal.legal_compliance_decision_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_decision_events_authenticated_insert ON legal.legal_compliance_decision_events
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_decision_events_service_role_all ON legal.legal_compliance_decision_events
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_compliance_decision_events TO authenticated;
GRANT ALL ON legal.legal_compliance_decision_events TO service_role;

COMMENT ON COLUMN legal.legal_compliance_decision_events.event_type IS 'approve | reject | grant_exception | close | reopen';
COMMENT ON TABLE legal.legal_compliance_decision_events IS 'P2.9: Audit-Trail für finale Entscheidungen und Closure';
