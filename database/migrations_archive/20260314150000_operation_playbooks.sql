-- P42u: Operational Playbooks & Guided Resolution Flows

-- Playbook definitions
CREATE TABLE IF NOT EXISTS finance.operation_playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  playbook_status TEXT NOT NULL DEFAULT 'active' CHECK (playbook_status IN ('active', 'archived', 'draft')),
  document_type TEXT,
  operation_type TEXT,
  current_stage TEXT,
  current_status TEXT,
  compliance_flag TEXT,
  priority_band TEXT,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_playbooks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_playbooks" ON finance.operation_playbooks;
CREATE POLICY "tenant_isolation_op_playbooks"
  ON finance.operation_playbooks FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_playbooks_tenant ON finance.operation_playbooks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_playbooks_status ON finance.operation_playbooks(tenant_id, playbook_status);

-- Playbook step definitions
CREATE TABLE IF NOT EXISTS finance.operation_playbook_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  playbook_id UUID NOT NULL REFERENCES finance.operation_playbooks(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  action_type TEXT NOT NULL CHECK (action_type IN ('manual', 'confirmation', 'note_required', 'attachment_required', 'status_transition', 'review')),
  requirement_type TEXT NOT NULL DEFAULT 'mandatory' CHECK (requirement_type IN ('mandatory', 'optional', 'conditional')),
  skippable BOOLEAN NOT NULL DEFAULT false,
  estimated_minutes INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (playbook_id, step_order)
);

ALTER TABLE finance.operation_playbook_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_playbook_steps" ON finance.operation_playbook_steps;
CREATE POLICY "tenant_isolation_op_playbook_steps"
  ON finance.operation_playbook_steps FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_playbook_steps_playbook ON finance.operation_playbook_steps(playbook_id, step_order);

-- Playbook executions
CREATE TABLE IF NOT EXISTS finance.operation_playbook_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  playbook_id UUID NOT NULL REFERENCES finance.operation_playbooks(id),
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  execution_status TEXT NOT NULL DEFAULT 'active' CHECK (execution_status IN ('active', 'completed', 'cancelled', 'blocked')),
  launched_from TEXT NOT NULL DEFAULT 'single' CHECK (launched_from IN ('single', 'bulk')),
  launched_by UUID REFERENCES auth.users(id),
  launched_by_label TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_playbook_executions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_pb_executions" ON finance.operation_playbook_executions;
CREATE POLICY "tenant_isolation_op_pb_executions"
  ON finance.operation_playbook_executions FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_pb_exec_tenant_doc ON finance.operation_playbook_executions(tenant_id, document_type, document_id);
CREATE INDEX IF NOT EXISTS idx_op_pb_exec_status ON finance.operation_playbook_executions(tenant_id, execution_status);
CREATE INDEX IF NOT EXISTS idx_op_pb_exec_playbook ON finance.operation_playbook_executions(playbook_id);
CREATE INDEX IF NOT EXISTS idx_op_pb_exec_due ON finance.operation_playbook_executions(tenant_id, due_at) WHERE due_at IS NOT NULL;

-- Execution steps (runtime)
CREATE TABLE IF NOT EXISTS finance.operation_playbook_execution_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  execution_id UUID NOT NULL REFERENCES finance.operation_playbook_executions(id) ON DELETE CASCADE,
  step_definition_id UUID NOT NULL REFERENCES finance.operation_playbook_steps(id),
  step_order INT NOT NULL,
  step_status TEXT NOT NULL DEFAULT 'pending' CHECK (step_status IN ('pending', 'in_progress', 'completed', 'skipped', 'blocked')),
  assignee_id UUID REFERENCES auth.users(id),
  assignee_label TEXT,
  evidence_text TEXT,
  evidence_attachment_id TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  skipped_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_playbook_execution_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_pb_exec_steps" ON finance.operation_playbook_execution_steps;
CREATE POLICY "tenant_isolation_op_pb_exec_steps"
  ON finance.operation_playbook_execution_steps FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_pb_exec_steps_exec ON finance.operation_playbook_execution_steps(execution_id, step_order);
CREATE INDEX IF NOT EXISTS idx_op_pb_exec_steps_status ON finance.operation_playbook_execution_steps(tenant_id, step_status);
