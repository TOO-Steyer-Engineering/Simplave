-- P43o: Continuous Control Monitoring, Compliance Surveillance & Operational Policy Drift Detection

-- Control profiles
CREATE TABLE IF NOT EXISTS finance.operation_control_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  control_scope TEXT NOT NULL,
  checks_config JSONB DEFAULT '{}',
  severity_profile JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_control_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_control_profiles" ON finance.operation_control_profiles;
CREATE POLICY "tenant_isolation_op_control_profiles"
  ON finance.operation_control_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_control_profiles_tenant ON finance.operation_control_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_control_profiles_status ON finance.operation_control_profiles(tenant_id, status);

-- Control runs
CREATE TABLE IF NOT EXISTS finance.operation_control_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_control_profiles(id) ON DELETE CASCADE,
  run_scope TEXT NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary JSONB DEFAULT '{}',
  issue_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  executed_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_control_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_control_runs" ON finance.operation_control_runs;
CREATE POLICY "tenant_isolation_op_control_runs"
  ON finance.operation_control_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_control_runs_tenant ON finance.operation_control_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_control_runs_profile ON finance.operation_control_runs(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_control_runs_executed ON finance.operation_control_runs(executed_at DESC);

-- Control findings
CREATE TABLE IF NOT EXISTS finance.operation_control_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id UUID NOT NULL REFERENCES finance.operation_control_runs(id) ON DELETE CASCADE,
  finding_type TEXT NOT NULL,
  finding_status TEXT NOT NULL DEFAULT 'open' CHECK (finding_status IN ('open', 'acknowledged', 'remediated', 'dismissed')),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  source_reference JSONB DEFAULT '{}',
  finding_payload JSONB DEFAULT '{}',
  remediation_hint JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_control_findings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_control_findings" ON finance.operation_control_findings;
CREATE POLICY "tenant_isolation_op_control_findings"
  ON finance.operation_control_findings FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_control_findings_tenant ON finance.operation_control_findings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_control_findings_run ON finance.operation_control_findings(run_id);
CREATE INDEX IF NOT EXISTS idx_op_control_findings_status ON finance.operation_control_findings(tenant_id, finding_status);
CREATE INDEX IF NOT EXISTS idx_op_control_findings_severity ON finance.operation_control_findings(tenant_id, severity);
