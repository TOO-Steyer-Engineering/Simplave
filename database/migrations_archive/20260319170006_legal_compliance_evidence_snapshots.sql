-- P2.7: Legal Compliance Evidence Snapshots – tenant-bezogene Audit-Nachweise
-- Spec: p2_7_exportable_compliance_evidence_snapshots_audit_delivery

CREATE TABLE IF NOT EXISTS legal.legal_compliance_evidence_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  source_time_window_days integer NOT NULL DEFAULT 30,
  generation_trigger text NOT NULL DEFAULT 'manual',
  snapshot_payload jsonb NOT NULL,
  metadata jsonb
);

CREATE INDEX IF NOT EXISTS idx_legal_compliance_evidence_snapshots_tenant
  ON legal.legal_compliance_evidence_snapshots(tenant_id, created_at DESC);

ALTER TABLE legal.legal_compliance_evidence_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_compliance_evidence_snapshots_authenticated_select
  ON legal.legal_compliance_evidence_snapshots FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_compliance_evidence_snapshots_authenticated_insert
  ON legal.legal_compliance_evidence_snapshots FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_compliance_evidence_snapshots_service_role_all
  ON legal.legal_compliance_evidence_snapshots FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_compliance_evidence_snapshots TO authenticated;
GRANT ALL ON legal.legal_compliance_evidence_snapshots TO service_role;

COMMENT ON COLUMN legal.legal_compliance_evidence_snapshots.generation_trigger IS 'manual | scheduled';
COMMENT ON COLUMN legal.legal_compliance_evidence_snapshots.snapshot_payload IS 'Compliance, effectiveness, trends – audit-ready structure';
