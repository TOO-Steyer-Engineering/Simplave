-- P43i: Advanced Forecasting, Scenario Planning & Manager Controls for Operational Load

-- Scenario profiles
CREATE TABLE IF NOT EXISTS finance.operation_scenario_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  scenario_type TEXT NOT NULL CHECK (scenario_type IN ('capacity', 'sla', 'review_backlog', 'escalation_mix', 'composite')),
  assumption_config JSONB DEFAULT '{}',
  threshold_profile JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_scenario_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_scenario_profiles" ON finance.operation_scenario_profiles;
CREATE POLICY "tenant_isolation_op_scenario_profiles"
  ON finance.operation_scenario_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_scenario_profiles_tenant ON finance.operation_scenario_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_scenario_profiles_status ON finance.operation_scenario_profiles(tenant_id, status);

-- Scenario runs
CREATE TABLE IF NOT EXISTS finance.operation_scenario_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_scenario_profiles(id) ON DELETE CASCADE,
  run_scope TEXT NOT NULL,
  baseline_reference JSONB DEFAULT '{}',
  intervention_config JSONB DEFAULT '{}',
  result_payload JSONB DEFAULT '{}',
  run_status TEXT NOT NULL DEFAULT 'generated' CHECK (run_status IN ('generated', 'applied', 'archived')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_scenario_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_scenario_runs" ON finance.operation_scenario_runs;
CREATE POLICY "tenant_isolation_op_scenario_runs"
  ON finance.operation_scenario_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_scenario_runs_tenant ON finance.operation_scenario_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_scenario_runs_profile ON finance.operation_scenario_runs(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_scenario_runs_created ON finance.operation_scenario_runs(created_at DESC);

-- Manager controls
CREATE TABLE IF NOT EXISTS finance.operation_manager_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  control_scope TEXT NOT NULL,
  control_code TEXT NOT NULL,
  control_value JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active',
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, control_scope, control_code)
);

ALTER TABLE finance.operation_manager_controls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_manager_controls" ON finance.operation_manager_controls;
CREATE POLICY "tenant_isolation_op_manager_controls"
  ON finance.operation_manager_controls FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_manager_controls_tenant ON finance.operation_manager_controls(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_manager_controls_scope ON finance.operation_manager_controls(tenant_id, control_scope);
