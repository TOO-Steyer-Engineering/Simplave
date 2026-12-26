-- P43t: Operational Benchmarking, Maturity Scoring & Health Index Framework

-- Benchmark profiles
CREATE TABLE IF NOT EXISTS finance.operation_benchmark_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  scoring_config JSONB DEFAULT '{}',
  domain_weights JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_benchmark_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_benchmark_profiles" ON finance.operation_benchmark_profiles;
CREATE POLICY "tenant_isolation_op_benchmark_profiles"
  ON finance.operation_benchmark_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_benchmark_profiles_tenant ON finance.operation_benchmark_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_benchmark_profiles_status ON finance.operation_benchmark_profiles(tenant_id, status);

-- Health snapshots
CREATE TABLE IF NOT EXISTS finance.operation_health_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_benchmark_profiles(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  score_payload JSONB DEFAULT '{}',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_health_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_health_snapshots" ON finance.operation_health_snapshots;
CREATE POLICY "tenant_isolation_op_health_snapshots"
  ON finance.operation_health_snapshots FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_health_snapshots_tenant ON finance.operation_health_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_health_snapshots_profile ON finance.operation_health_snapshots(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_health_snapshots_period ON finance.operation_health_snapshots(profile_id, period_start, period_end);

-- Maturity assessments
CREATE TABLE IF NOT EXISTS finance.operation_maturity_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assessment_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  scope JSONB DEFAULT '{}',
  summary JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, assessment_code)
);

ALTER TABLE finance.operation_maturity_assessments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_maturity_assessments" ON finance.operation_maturity_assessments;
CREATE POLICY "tenant_isolation_op_maturity_assessments"
  ON finance.operation_maturity_assessments FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_maturity_assessments_tenant ON finance.operation_maturity_assessments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_maturity_assessments_status ON finance.operation_maturity_assessments(tenant_id, status);
