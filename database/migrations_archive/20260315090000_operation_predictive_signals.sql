-- P43f: Forecasting, Predictive Ops Signals & Proactive Capacity/Risk Guidance

-- Predictive policies
CREATE TABLE IF NOT EXISTS finance.operation_predictive_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  signal_type TEXT NOT NULL CHECK (signal_type IN ('sla_breach_risk', 'escalation_risk', 'ownership_pressure', 'review_backlog_pressure')),
  threshold_config JSONB DEFAULT '{}',
  scoring_rules JSONB DEFAULT '{}',
  applies_to_scope JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_predictive_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_predictive_policies" ON finance.operation_predictive_policies;
CREATE POLICY "tenant_isolation_op_predictive_policies"
  ON finance.operation_predictive_policies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_predictive_policies_tenant ON finance.operation_predictive_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_predictive_policies_status ON finance.operation_predictive_policies(tenant_id, status);

-- Predictive snapshots
CREATE TABLE IF NOT EXISTS finance.operation_predictive_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_scope TEXT NOT NULL,
  reference_id UUID,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  signal_payload JSONB DEFAULT '{}',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'active'
);

ALTER TABLE finance.operation_predictive_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_predictive_snapshots" ON finance.operation_predictive_snapshots;
CREATE POLICY "tenant_isolation_op_predictive_snapshots"
  ON finance.operation_predictive_snapshots FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_predictive_snapshots_tenant ON finance.operation_predictive_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_predictive_snapshots_period ON finance.operation_predictive_snapshots(tenant_id, period_start, period_end);

-- Predictive alerts
CREATE TABLE IF NOT EXISTS finance.operation_predictive_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  signal_type TEXT NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  trigger_reason TEXT NOT NULL,
  recommended_action JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_predictive_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_predictive_alerts" ON finance.operation_predictive_alerts;
CREATE POLICY "tenant_isolation_op_predictive_alerts"
  ON finance.operation_predictive_alerts FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_predictive_alerts_tenant ON finance.operation_predictive_alerts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_predictive_alerts_status ON finance.operation_predictive_alerts(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_predictive_alerts_document ON finance.operation_predictive_alerts(tenant_id, document_id);
