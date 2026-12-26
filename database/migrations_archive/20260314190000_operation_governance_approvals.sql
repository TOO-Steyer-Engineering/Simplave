-- P42y: Ops Governance, Approval Gates, Exception Handling & Controlled Overrides

-- Governance policies
CREATE TABLE IF NOT EXISTS finance.operation_governance_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'draft')),
  governed_action_type TEXT NOT NULL,
  document_type_filter TEXT,
  compliance_risk_filter TEXT,
  severity_filter TEXT,
  stage_filter TEXT,
  status_filter TEXT,
  level_filter INT,
  approval_mode TEXT NOT NULL DEFAULT 'single' CHECK (approval_mode IN ('none', 'single', 'multi')),
  min_approvals INT DEFAULT 1,
  override_allowed BOOLEAN NOT NULL DEFAULT false,
  exception_allowed BOOLEAN NOT NULL DEFAULT false,
  auto_expire_hours INT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_governance_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_gov_policies" ON finance.operation_governance_policies;
CREATE POLICY "tenant_isolation_op_gov_policies"
  ON finance.operation_governance_policies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_gov_policies_tenant ON finance.operation_governance_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_gov_policies_action ON finance.operation_governance_policies(tenant_id, governed_action_type);

-- Approval requests
CREATE TABLE IF NOT EXISTS finance.operation_approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  policy_id UUID NOT NULL REFERENCES finance.operation_governance_policies(id),
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  request_source TEXT NOT NULL CHECK (request_source IN ('manual', 'orchestration', 'playbook', 'escalation', 'major_incident', 'review', 'other')),
  requested_action_type TEXT NOT NULL,
  request_status TEXT NOT NULL DEFAULT 'open' CHECK (request_status IN ('open', 'approved', 'rejected', 'expired', 'cancelled')),
  payload JSONB DEFAULT '{}',
  requested_by UUID REFERENCES auth.users(id),
  requested_by_label TEXT,
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_approval_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_approval_reqs" ON finance.operation_approval_requests;
CREATE POLICY "tenant_isolation_op_approval_reqs"
  ON finance.operation_approval_requests FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_approval_reqs_tenant ON finance.operation_approval_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_approval_reqs_status ON finance.operation_approval_requests(tenant_id, request_status);
CREATE INDEX IF NOT EXISTS idx_op_approval_reqs_doc ON finance.operation_approval_requests(tenant_id, document_type, document_id);

-- Approval decisions
CREATE TABLE IF NOT EXISTS finance.operation_approval_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES finance.operation_approval_requests(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject')),
  decided_by UUID REFERENCES auth.users(id),
  decided_by_label TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT
);

ALTER TABLE finance.operation_approval_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_approval_dec" ON finance.operation_approval_decisions;
CREATE POLICY "tenant_isolation_op_approval_dec"
  ON finance.operation_approval_decisions FOR ALL
  USING (request_id IN (SELECT id FROM finance.operation_approval_requests WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID));

CREATE INDEX IF NOT EXISTS idx_op_approval_dec_request ON finance.operation_approval_decisions(request_id);

-- Exceptions
CREATE TABLE IF NOT EXISTS finance.operation_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  exception_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'expired')),
  reason TEXT NOT NULL,
  risk_note TEXT,
  opened_by UUID REFERENCES auth.users(id),
  opened_by_label TEXT,
  resolved_by UUID REFERENCES auth.users(id),
  resolved_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_exceptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_exceptions" ON finance.operation_exceptions;
CREATE POLICY "tenant_isolation_op_exceptions"
  ON finance.operation_exceptions FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_exceptions_tenant ON finance.operation_exceptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_exceptions_status ON finance.operation_exceptions(tenant_id, status);

-- Overrides
CREATE TABLE IF NOT EXISTS finance.operation_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  governed_action_type TEXT NOT NULL,
  override_reason TEXT NOT NULL,
  approved_request_id UUID REFERENCES finance.operation_approval_requests(id),
  executed_by UUID REFERENCES auth.users(id),
  executed_by_label TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_overrides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_overrides" ON finance.operation_overrides;
CREATE POLICY "tenant_isolation_op_overrides"
  ON finance.operation_overrides FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_overrides_tenant ON finance.operation_overrides(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_overrides_doc ON finance.operation_overrides(tenant_id, document_type, document_id);
