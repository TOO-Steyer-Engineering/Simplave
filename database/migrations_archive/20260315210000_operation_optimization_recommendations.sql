-- P43r: Portfolio Optimization Recommendations, Capacity Rebalancing & Actionable Improvement Suggestions

-- Optimization profiles
CREATE TABLE IF NOT EXISTS finance.operation_optimization_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  target_scope TEXT NOT NULL,
  weighting_config JSONB DEFAULT '{}',
  recommendation_config JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_optimization_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_optimization_profiles" ON finance.operation_optimization_profiles;
CREATE POLICY "tenant_isolation_op_optimization_profiles"
  ON finance.operation_optimization_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_optimization_profiles_tenant ON finance.operation_optimization_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_optimization_profiles_status ON finance.operation_optimization_profiles(tenant_id, status);

-- Optimization runs
CREATE TABLE IF NOT EXISTS finance.operation_optimization_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_optimization_profiles(id) ON DELETE CASCADE,
  run_scope TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'completed',
  created_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_optimization_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_optimization_runs" ON finance.operation_optimization_runs;
CREATE POLICY "tenant_isolation_op_optimization_runs"
  ON finance.operation_optimization_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_optimization_runs_tenant ON finance.operation_optimization_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_optimization_runs_profile ON finance.operation_optimization_runs(profile_id);

-- Optimization recommendations
CREATE TABLE IF NOT EXISTS finance.operation_optimization_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id UUID NOT NULL REFERENCES finance.operation_optimization_runs(id) ON DELETE CASCADE,
  recommendation_type TEXT NOT NULL,
  priority_rank INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'accepted', 'dismissed', 'applied_reference_only')),
  rationale_payload JSONB DEFAULT '{}',
  expected_impact JSONB DEFAULT '{}',
  source_links JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_optimization_recommendations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_optimization_recommendations" ON finance.operation_optimization_recommendations;
CREATE POLICY "tenant_isolation_op_optimization_recommendations"
  ON finance.operation_optimization_recommendations FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_optimization_recommendations_tenant ON finance.operation_optimization_recommendations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_optimization_recommendations_run ON finance.operation_optimization_recommendations(run_id);
CREATE INDEX IF NOT EXISTS idx_op_optimization_recommendations_status ON finance.operation_optimization_recommendations(tenant_id, status);
