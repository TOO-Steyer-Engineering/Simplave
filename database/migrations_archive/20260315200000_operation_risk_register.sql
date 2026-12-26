-- P43q: Exception & Risk Register, Remediation Programs & Cross-Case Risk Tracking

-- Risk register
CREATE TABLE IF NOT EXISTS finance.operation_risk_register (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  risk_code TEXT NOT NULL,
  title TEXT NOT NULL,
  risk_category TEXT NOT NULL,
  severity TEXT NOT NULL,
  likelihood TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'monitored', 'in_mitigation', 'accepted', 'closed', 'archived')),
  summary TEXT,
  owner_user_id UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, risk_code)
);

ALTER TABLE finance.operation_risk_register ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_risk_register" ON finance.operation_risk_register;
CREATE POLICY "tenant_isolation_op_risk_register"
  ON finance.operation_risk_register FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_risk_register_tenant ON finance.operation_risk_register(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_risk_register_status ON finance.operation_risk_register(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_risk_register_severity ON finance.operation_risk_register(tenant_id, severity);

-- Exception register
CREATE TABLE IF NOT EXISTS finance.operation_exception_register (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exception_code TEXT NOT NULL,
  title TEXT NOT NULL,
  exception_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'expired', 'revoked', 'closed')),
  justification TEXT,
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, exception_code)
);

ALTER TABLE finance.operation_exception_register ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_exception_register" ON finance.operation_exception_register;
CREATE POLICY "tenant_isolation_op_exception_register"
  ON finance.operation_exception_register FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_exception_register_tenant ON finance.operation_exception_register(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_exception_register_status ON finance.operation_exception_register(tenant_id, status);

-- Register links
CREATE TABLE IF NOT EXISTS finance.operation_register_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  link_type TEXT NOT NULL,
  risk_id UUID REFERENCES finance.operation_risk_register(id) ON DELETE CASCADE,
  exception_id UUID REFERENCES finance.operation_exception_register(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  case_group_id UUID REFERENCES finance.operation_case_groups(id) ON DELETE SET NULL,
  control_finding_id UUID REFERENCES finance.operation_control_findings(id) ON DELETE SET NULL,
  service_obligation_id UUID,
  governance_request_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_register_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_register_links" ON finance.operation_register_links;
CREATE POLICY "tenant_isolation_op_register_links"
  ON finance.operation_register_links FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_register_links_tenant ON finance.operation_register_links(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_register_links_risk ON finance.operation_register_links(risk_id) WHERE risk_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_op_register_links_exception ON finance.operation_register_links(exception_id) WHERE exception_id IS NOT NULL;

-- Remediation programs
CREATE TABLE IF NOT EXISTS finance.operation_remediation_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'blocked', 'completed', 'archived')),
  summary TEXT,
  owner_user_id UUID REFERENCES auth.users(id),
  due_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, program_code)
);

ALTER TABLE finance.operation_remediation_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_remediation_programs" ON finance.operation_remediation_programs;
CREATE POLICY "tenant_isolation_op_remediation_programs"
  ON finance.operation_remediation_programs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_remediation_programs_tenant ON finance.operation_remediation_programs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_remediation_programs_status ON finance.operation_remediation_programs(tenant_id, status);

-- Remediation program items
CREATE TABLE IF NOT EXISTS finance.operation_remediation_program_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES finance.operation_remediation_programs(id) ON DELETE CASCADE,
  item_order INT NOT NULL,
  source_type TEXT NOT NULL,
  source_reference JSONB DEFAULT '{}',
  item_status TEXT NOT NULL DEFAULT 'open' CHECK (item_status IN ('open', 'in_progress', 'blocked', 'done', 'waived')),
  owner_user_id UUID REFERENCES auth.users(id),
  due_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_remediation_program_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_remediation_items" ON finance.operation_remediation_program_items;
CREATE POLICY "tenant_isolation_op_remediation_items"
  ON finance.operation_remediation_program_items FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_remediation_items_program ON finance.operation_remediation_program_items(program_id);
CREATE INDEX IF NOT EXISTS idx_op_remediation_items_status ON finance.operation_remediation_program_items(tenant_id, item_status);
