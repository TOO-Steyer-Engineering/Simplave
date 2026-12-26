-- P2.10: SLA, Escalation Governance & Auto-Closure Controls
-- Spec: p2_10_sla_escalation_governance_auto_closure_controls
--
-- SLA und Governance logisch von Resolution/Closure getrennt.
-- Tenant-sicher, revisionsnah.

-- SLA & Due-Date pro Resolution
CREATE TABLE IF NOT EXISTS legal.legal_compliance_sla (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resolution_id uuid NOT NULL REFERENCES legal.legal_compliance_resolutions(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  target_review_at timestamptz,
  target_resolution_at timestamptz,
  overdue_since timestamptz,
  sla_status text NOT NULL DEFAULT 'on_track',
  governance_escalated_at timestamptz,
  governance_escalation_level integer DEFAULT 0,
  eligible_for_auto_closure boolean NOT NULL DEFAULT false,
  auto_closed_at timestamptz,
  auto_closure_reason text,
  auto_closure_disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (resolution_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_sla_tenant
  ON legal.legal_compliance_sla(tenant_id, sla_status);
CREATE INDEX IF NOT EXISTS idx_legal_compliance_sla_overdue
  ON legal.legal_compliance_sla(tenant_id, overdue_since) WHERE overdue_since IS NOT NULL;

ALTER TABLE legal.legal_compliance_sla ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_sla_authenticated_select ON legal.legal_compliance_sla
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_sla_authenticated_insert ON legal.legal_compliance_sla
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_sla_authenticated_update ON legal.legal_compliance_sla
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY legal_compliance_sla_service_role_all ON legal.legal_compliance_sla
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.legal_compliance_sla TO authenticated;
GRANT ALL ON legal.legal_compliance_sla TO service_role;

COMMENT ON COLUMN legal.legal_compliance_sla.sla_status IS 'on_track | approaching_due | overdue | governance_escalated';
COMMENT ON TABLE legal.legal_compliance_sla IS 'P2.10: SLA, Due-Date und Governance pro Resolution';

-- SLA/Governance/Auto-Closure Audit Trail
CREATE TABLE IF NOT EXISTS legal.legal_compliance_sla_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sla_id uuid NOT NULL REFERENCES legal.legal_compliance_sla(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  from_status text,
  to_status text,
  performed_at timestamptz NOT NULL DEFAULT now(),
  reason text
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_sla_events_sla
  ON legal.legal_compliance_sla_events(sla_id, performed_at DESC);

ALTER TABLE legal.legal_compliance_sla_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_sla_events_authenticated_select ON legal.legal_compliance_sla_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_sla_events_authenticated_insert ON legal.legal_compliance_sla_events
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_sla_events_service_role_all ON legal.legal_compliance_sla_events
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_compliance_sla_events TO authenticated;
GRANT ALL ON legal.legal_compliance_sla_events TO service_role;

COMMENT ON COLUMN legal.legal_compliance_sla_events.event_type IS 'sla_set | overdue | governance_escalated | auto_closure_check | auto_closure_executed';
COMMENT ON TABLE legal.legal_compliance_sla_events IS 'P2.10: Audit-Trail für SLA, Governance und Auto-Closure';
