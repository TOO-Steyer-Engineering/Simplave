-- P42x: Policy Orchestration, Cross-System Automation Rules & Deterministic Action Dispatch

-- Orchestration policies
CREATE TABLE IF NOT EXISTS finance.operation_orchestration_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  priority INT NOT NULL DEFAULT 0,
  trigger_source TEXT NOT NULL CHECK (trigger_source IN ('sla_breach', 'sla_risk', 'compliance', 'escalation', 'playbook', 'manual', 'bulk', 'system')),
  filters JSONB DEFAULT '{}',
  auto_apply BOOLEAN NOT NULL DEFAULT false,
  cooldown_minutes INT,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_orchestration_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_orch_policies" ON finance.operation_orchestration_policies;
CREATE POLICY "tenant_isolation_op_orch_policies"
  ON finance.operation_orchestration_policies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_orch_policies_tenant ON finance.operation_orchestration_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_orch_policies_status ON finance.operation_orchestration_policies(tenant_id, status);

-- Orchestration actions (per policy)
CREATE TABLE IF NOT EXISTS finance.operation_orchestration_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES finance.operation_orchestration_policies(id) ON DELETE CASCADE,
  action_order INT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('launch_playbook', 'create_escalation', 'notify_assignee', 'notify_role', 'assign_owner', 'add_timeline_note', 'request_review_session_flag', 'analytics_marker', 'no_op')),
  target_scope TEXT,
  payload JSONB DEFAULT '{}',
  blocking_strategy TEXT DEFAULT 'fail_fast' CHECK (blocking_strategy IN ('fail_fast', 'continue_on_error')),
  idempotency_mode TEXT DEFAULT 'per_run' CHECK (idempotency_mode IN ('per_run', 'per_period', 'per_trigger_key')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (policy_id, action_order)
);

ALTER TABLE finance.operation_orchestration_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_orch_actions" ON finance.operation_orchestration_actions;
CREATE POLICY "tenant_isolation_op_orch_actions"
  ON finance.operation_orchestration_actions FOR ALL
  USING (policy_id IN (SELECT id FROM finance.operation_orchestration_policies WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID));

CREATE INDEX IF NOT EXISTS idx_op_orch_actions_policy ON finance.operation_orchestration_actions(policy_id, action_order);

-- Orchestration runs
CREATE TABLE IF NOT EXISTS finance.operation_orchestration_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  policy_id UUID NOT NULL REFERENCES finance.operation_orchestration_policies(id),
  run_status TEXT NOT NULL DEFAULT 'matched' CHECK (run_status IN ('matched', 'applied', 'skipped', 'blocked', 'error')),
  launched_from TEXT NOT NULL DEFAULT 'single' CHECK (launched_from IN ('single', 'bulk', 'system')),
  trigger_key TEXT NOT NULL,
  blocked_reason TEXT,
  applied_actions JSONB DEFAULT '[]',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_orchestration_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_orch_runs" ON finance.operation_orchestration_runs;
CREATE POLICY "tenant_isolation_op_orch_runs"
  ON finance.operation_orchestration_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_orch_runs_tenant_doc ON finance.operation_orchestration_runs(tenant_id, document_type, document_id);
CREATE INDEX IF NOT EXISTS idx_op_orch_runs_policy ON finance.operation_orchestration_runs(policy_id);
CREATE INDEX IF NOT EXISTS idx_op_orch_runs_status ON finance.operation_orchestration_runs(tenant_id, run_status);
CREATE INDEX IF NOT EXISTS idx_op_orch_runs_trigger ON finance.operation_orchestration_runs(tenant_id, trigger_key, run_status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_op_orch_runs_dup_guard ON finance.operation_orchestration_runs(tenant_id, document_type, document_id, policy_id, trigger_key) WHERE run_status IN ('matched', 'applied');

-- Run actions (per run)
CREATE TABLE IF NOT EXISTS finance.operation_orchestration_run_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES finance.operation_orchestration_runs(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  action_status TEXT NOT NULL DEFAULT 'pending' CHECK (action_status IN ('pending', 'applied', 'skipped', 'blocked', 'error')),
  target_reference TEXT,
  execution_note TEXT,
  evidence JSONB DEFAULT '{}',
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_orchestration_run_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_orch_run_actions" ON finance.operation_orchestration_run_actions;
CREATE POLICY "tenant_isolation_op_orch_run_actions"
  ON finance.operation_orchestration_run_actions FOR ALL
  USING (run_id IN (SELECT id FROM finance.operation_orchestration_runs WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID));

CREATE INDEX IF NOT EXISTS idx_op_orch_run_actions_run ON finance.operation_orchestration_run_actions(run_id);
