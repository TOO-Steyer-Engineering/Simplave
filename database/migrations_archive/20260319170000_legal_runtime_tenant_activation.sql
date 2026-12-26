-- =====================================================
-- LEGAL P2.0: Tenant Runtime Activation, Assignments, Audit
-- Module: legal_p20_runtime_activation_tenant_rollout_operations
-- Spec: easy_erp_p2_0_legal_runtime_activation_tenant_rollout_operations_cursor_spec.json
-- =====================================================

-- tenant_legal_runtime_assignments – Aktiver Legal Runtime Stand je Tenant
CREATE TABLE IF NOT EXISTS legal.tenant_legal_runtime_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL,
  release_snapshot_id uuid REFERENCES legal.legal_release_snapshots(id) ON DELETE SET NULL,
  release_status text NOT NULL DEFAULT 'inactive' CHECK (release_status IN ('inactive', 'scheduled', 'active', 'rolled_back', 'superseded')),
  activation_mode text NOT NULL DEFAULT 'manual' CHECK (activation_mode IN ('manual', 'country_default', 'tenant_override', 'staged_rollout')),
  effective_from timestamptz,
  effective_to timestamptz,
  previous_assignment_id uuid REFERENCES legal.tenant_legal_runtime_assignments(id) ON DELETE SET NULL,
  assigned_by uuid,
  assigned_at timestamptz,
  rollback_allowed boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, jurisdiction_code, effective_from)
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_runtime_assignments_tenant ON legal.tenant_legal_runtime_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_runtime_assignments_jur ON legal.tenant_legal_runtime_assignments(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_runtime_assignments_status ON legal.tenant_legal_runtime_assignments(release_status);

ALTER TABLE legal.tenant_legal_runtime_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_legal_runtime_assignments_authenticated_select ON legal.tenant_legal_runtime_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY tenant_legal_runtime_assignments_authenticated_insert ON legal.tenant_legal_runtime_assignments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY tenant_legal_runtime_assignments_authenticated_update ON legal.tenant_legal_runtime_assignments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY tenant_legal_runtime_assignments_service_role_all ON legal.tenant_legal_runtime_assignments FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.tenant_legal_runtime_assignments TO authenticated;
GRANT ALL ON legal.tenant_legal_runtime_assignments TO service_role;

-- tenant_legal_activation_audit – Audit-Trail für Zuweisungen, Aktivierungen, Rollbacks
CREATE TABLE IF NOT EXISTS legal.tenant_legal_activation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL,
  runtime_assignment_id uuid REFERENCES legal.tenant_legal_runtime_assignments(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('assignment_created', 'assignment_scheduled', 'assignment_activated', 'assignment_rolled_back', 'acceptance_runtime_updated', 'enforcement_triggered')),
  event_payload jsonb,
  performed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_activation_audit_tenant ON legal.tenant_legal_activation_audit(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_activation_audit_jur ON legal.tenant_legal_activation_audit(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_activation_audit_created ON legal.tenant_legal_activation_audit(created_at DESC);

ALTER TABLE legal.tenant_legal_activation_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_legal_activation_audit_authenticated_select ON legal.tenant_legal_activation_audit FOR SELECT TO authenticated USING (true);
CREATE POLICY tenant_legal_activation_audit_authenticated_insert ON legal.tenant_legal_activation_audit FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY tenant_legal_activation_audit_service_role_all ON legal.tenant_legal_activation_audit FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON legal.tenant_legal_activation_audit TO authenticated;
GRANT ALL ON legal.tenant_legal_activation_audit TO service_role;

-- tenant_legal_acceptance_runtime – Runtime-Konfiguration für Acceptance-Enforcement je Tenant
CREATE TABLE IF NOT EXISTS legal.tenant_legal_acceptance_runtime (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  enforcement_mode text NOT NULL DEFAULT 'soft_block' CHECK (enforcement_mode IN ('notice_only', 'soft_block', 'hard_block')),
  active_version_id uuid REFERENCES legal.legal_document_versions(id) ON DELETE SET NULL,
  active_from timestamptz,
  grace_period_until timestamptz,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, jurisdiction_code, document_kind)
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_acceptance_runtime_tenant ON legal.tenant_legal_acceptance_runtime(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_acceptance_runtime_jur ON legal.tenant_legal_acceptance_runtime(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_tenant_legal_acceptance_runtime_doc ON legal.tenant_legal_acceptance_runtime(document_kind);

ALTER TABLE legal.tenant_legal_acceptance_runtime ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_legal_acceptance_runtime_authenticated_select ON legal.tenant_legal_acceptance_runtime FOR SELECT TO authenticated USING (true);
CREATE POLICY tenant_legal_acceptance_runtime_authenticated_insert ON legal.tenant_legal_acceptance_runtime FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY tenant_legal_acceptance_runtime_authenticated_update ON legal.tenant_legal_acceptance_runtime FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY tenant_legal_acceptance_runtime_service_role_all ON legal.tenant_legal_acceptance_runtime FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON legal.tenant_legal_acceptance_runtime TO authenticated;
GRANT ALL ON legal.tenant_legal_acceptance_runtime TO service_role;
