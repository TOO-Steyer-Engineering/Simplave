-- P43n: Operational SLA Contracting, Service Commitments & Breach Obligation Profiles

-- Service profiles
CREATE TABLE IF NOT EXISTS finance.operation_service_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  profile_scope TEXT NOT NULL,
  filters JSONB DEFAULT '{}',
  response_commitment JSONB DEFAULT '{}',
  handling_window JSONB DEFAULT '{}',
  escalation_ladder JSONB DEFAULT '[]',
  communication_expectations JSONB DEFAULT '{}',
  review_expectations JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_service_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_service_profiles" ON finance.operation_service_profiles;
CREATE POLICY "tenant_isolation_op_service_profiles"
  ON finance.operation_service_profiles FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_service_profiles_tenant ON finance.operation_service_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_service_profiles_status ON finance.operation_service_profiles(tenant_id, status);

-- Service profile assignments
CREATE TABLE IF NOT EXISTS finance.operation_service_profile_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  case_group_id UUID REFERENCES finance.operation_case_groups(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES finance.operation_service_profiles(id) ON DELETE CASCADE,
  assignment_source TEXT NOT NULL CHECK (assignment_source IN ('policy', 'manual', 'inherited', 'system')),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_service_profile_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_service_assignments" ON finance.operation_service_profile_assignments;
CREATE POLICY "tenant_isolation_op_service_assignments"
  ON finance.operation_service_profile_assignments FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_service_assignments_tenant ON finance.operation_service_profile_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_service_assignments_profile ON finance.operation_service_profile_assignments(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_service_assignments_document ON finance.operation_service_profile_assignments(document_id) WHERE document_id IS NOT NULL;

-- Service obligations
CREATE TABLE IF NOT EXISTS finance.operation_service_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  profile_id UUID NOT NULL REFERENCES finance.operation_service_profiles(id) ON DELETE CASCADE,
  obligation_type TEXT NOT NULL,
  obligation_status TEXT NOT NULL DEFAULT 'active' CHECK (obligation_status IN ('active', 'met', 'breached', 'waived', 'expired')),
  due_at TIMESTAMPTZ,
  payload JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_service_obligations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_service_obligations" ON finance.operation_service_obligations;
CREATE POLICY "tenant_isolation_op_service_obligations"
  ON finance.operation_service_obligations FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_service_obligations_tenant ON finance.operation_service_obligations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_service_obligations_profile ON finance.operation_service_obligations(profile_id);
CREATE INDEX IF NOT EXISTS idx_op_service_obligations_status ON finance.operation_service_obligations(tenant_id, obligation_status);
CREATE INDEX IF NOT EXISTS idx_op_service_obligations_due ON finance.operation_service_obligations(due_at) WHERE due_at IS NOT NULL;
