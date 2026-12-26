-- P43v: Operational Certification, Readiness Gates & Controlled Go-Live Qualification

-- Certification profiles
CREATE TABLE IF NOT EXISTS finance.operation_certification_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  scope JSONB DEFAULT '{}',
  gate_config JSONB DEFAULT '{}',
  validity_days INT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_certification_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_certification_profiles" ON finance.operation_certification_profiles;
CREATE POLICY "tenant_isolation_op_certification_profiles"
  ON finance.operation_certification_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_certification_profiles_tenant ON finance.operation_certification_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_certification_profiles_status ON finance.operation_certification_profiles(tenant_id, status);

-- Readiness gates
CREATE TABLE IF NOT EXISTS finance.operation_readiness_gates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_certification_profiles(id) ON DELETE CASCADE,
  gate_order INT NOT NULL DEFAULT 0,
  gate_code TEXT NOT NULL,
  gate_type TEXT NOT NULL,
  requirement_config JSONB DEFAULT '{}',
  severity_if_failed TEXT DEFAULT 'warning',
  blocking BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_readiness_gates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_readiness_gates" ON finance.operation_readiness_gates;
CREATE POLICY "tenant_isolation_op_readiness_gates"
  ON finance.operation_readiness_gates FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_readiness_gates_tenant ON finance.operation_readiness_gates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_readiness_gates_profile ON finance.operation_readiness_gates(profile_id);

-- Certification runs
CREATE TABLE IF NOT EXISTS finance.operation_certification_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_certification_profiles(id) ON DELETE CASCADE,
  run_scope JSONB DEFAULT '{}',
  result_status TEXT NOT NULL CHECK (result_status IN ('pass', 'conditional_pass', 'fail', 'expired')),
  result_payload JSONB DEFAULT '{}',
  valid_until TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_certification_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_certification_runs" ON finance.operation_certification_runs;
CREATE POLICY "tenant_isolation_op_certification_runs"
  ON finance.operation_certification_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_certification_runs_tenant ON finance.operation_certification_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_certification_runs_profile ON finance.operation_certification_runs(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_certification_runs_result ON finance.operation_certification_runs(tenant_id, result_status);
CREATE INDEX IF NOT EXISTS idx_op_certification_runs_valid_until ON finance.operation_certification_runs(tenant_id, valid_until);

-- Certification gate results
CREATE TABLE IF NOT EXISTS finance.operation_certification_gate_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id UUID NOT NULL REFERENCES finance.operation_certification_runs(id) ON DELETE CASCADE,
  gate_id UUID NOT NULL REFERENCES finance.operation_readiness_gates(id) ON DELETE CASCADE,
  gate_result TEXT NOT NULL CHECK (gate_result IN ('pass', 'warn', 'fail', 'skipped')),
  rationale_payload JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_certification_gate_results ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_certification_gate_results" ON finance.operation_certification_gate_results;
CREATE POLICY "tenant_isolation_op_certification_gate_results"
  ON finance.operation_certification_gate_results FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_certification_gate_results_tenant ON finance.operation_certification_gate_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_certification_gate_results_run ON finance.operation_certification_gate_results(run_id);
