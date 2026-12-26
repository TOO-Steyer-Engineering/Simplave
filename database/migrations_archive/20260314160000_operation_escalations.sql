-- P42v: Escalation Matrix, Major Incident Mode & Breach Automation

-- Escalation policies
CREATE TABLE IF NOT EXISTS finance.operation_escalation_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  policy_status TEXT NOT NULL DEFAULT 'active' CHECK (policy_status IN ('active', 'archived', 'draft')),
  severity_filter TEXT,
  document_type_filter TEXT,
  sla_state_filter TEXT,
  compliance_risk_filter TEXT,
  unassigned_age_minutes INT,
  escalation_level INT NOT NULL DEFAULT 1,
  target_role TEXT,
  target_team TEXT,
  target_user_id UUID REFERENCES auth.users(id),
  auto_trigger BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_escalation_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_esc_policies" ON finance.operation_escalation_policies;
CREATE POLICY "tenant_isolation_op_esc_policies"
  ON finance.operation_escalation_policies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_esc_policies_tenant ON finance.operation_escalation_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_esc_policies_status ON finance.operation_escalation_policies(tenant_id, policy_status);

-- Escalation events
CREATE TABLE IF NOT EXISTS finance.operation_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  policy_id UUID REFERENCES finance.operation_escalation_policies(id),
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  escalation_source TEXT NOT NULL CHECK (escalation_source IN ('manual', 'sla_risk', 'sla_breach', 'compliance', 'ownership_gap', 'inactivity', 'bulk_action', 'other')),
  escalation_level INT NOT NULL DEFAULT 1,
  reason TEXT,
  escalation_status TEXT NOT NULL DEFAULT 'open' CHECK (escalation_status IN ('open', 'acknowledged', 'resolved', 'dismissed')),
  target_role TEXT,
  target_team TEXT,
  target_user_id UUID REFERENCES auth.users(id),
  acknowledged_by UUID REFERENCES auth.users(id),
  acknowledged_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id),
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  trigger_key TEXT GENERATED ALWAYS AS (tenant_id::TEXT || ':' || document_type || ':' || document_id || ':' || escalation_source || ':' || escalation_level::TEXT) STORED
);

ALTER TABLE finance.operation_escalations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_escalations" ON finance.operation_escalations;
CREATE POLICY "tenant_isolation_op_escalations"
  ON finance.operation_escalations FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_escalations_tenant_doc ON finance.operation_escalations(tenant_id, document_type, document_id);
CREATE INDEX IF NOT EXISTS idx_op_escalations_status ON finance.operation_escalations(tenant_id, escalation_status);
CREATE INDEX IF NOT EXISTS idx_op_escalations_severity ON finance.operation_escalations(tenant_id, escalation_level);
CREATE INDEX IF NOT EXISTS idx_op_escalations_created ON finance.operation_escalations(tenant_id, created_at DESC);

-- Major incidents
CREATE TABLE IF NOT EXISTS finance.operation_major_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  incident_status TEXT NOT NULL DEFAULT 'open' CHECK (incident_status IN ('open', 'mitigating', 'resolved', 'closed')),
  title TEXT NOT NULL,
  summary TEXT,
  severity TEXT NOT NULL DEFAULT 'critical' CHECK (severity IN ('critical', 'high')),
  participants JSONB DEFAULT '[]',
  coordination_note TEXT,
  opened_by UUID REFERENCES auth.users(id),
  opened_by_label TEXT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_major_incidents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_major_incidents" ON finance.operation_major_incidents;
CREATE POLICY "tenant_isolation_op_major_incidents"
  ON finance.operation_major_incidents FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_major_incidents_tenant ON finance.operation_major_incidents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_major_incidents_status ON finance.operation_major_incidents(tenant_id, incident_status);
CREATE INDEX IF NOT EXISTS idx_op_major_incidents_doc ON finance.operation_major_incidents(tenant_id, document_type, document_id);
