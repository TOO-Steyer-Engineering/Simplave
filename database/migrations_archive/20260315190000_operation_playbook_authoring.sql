-- P43p: Operational Playbook Authoring Studio, Validation UX & Safe Simulation

-- Playbook drafts
CREATE TABLE IF NOT EXISTS finance.operation_playbook_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  base_playbook_id UUID REFERENCES finance.operation_playbooks(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'validated', 'archived', 'published')),
  scope_filters JSONB DEFAULT '{}',
  simulation_defaults JSONB DEFAULT '{}',
  validation_summary JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_playbook_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_playbook_drafts" ON finance.operation_playbook_drafts;
CREATE POLICY "tenant_isolation_op_playbook_drafts"
  ON finance.operation_playbook_drafts FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_playbook_drafts_tenant ON finance.operation_playbook_drafts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_playbook_drafts_status ON finance.operation_playbook_drafts(tenant_id, status);

-- Draft steps
CREATE TABLE IF NOT EXISTS finance.operation_playbook_draft_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  draft_id UUID NOT NULL REFERENCES finance.operation_playbook_drafts(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  action_type TEXT NOT NULL,
  requirement_type TEXT NOT NULL DEFAULT 'mandatory',
  skippable BOOLEAN NOT NULL DEFAULT false,
  conditional_logic JSONB DEFAULT '{}',
  evidence_requirements JSONB DEFAULT '{}',
  transition_payload JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (draft_id, step_order)
);

ALTER TABLE finance.operation_playbook_draft_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_playbook_draft_steps" ON finance.operation_playbook_draft_steps;
CREATE POLICY "tenant_isolation_op_playbook_draft_steps"
  ON finance.operation_playbook_draft_steps FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_playbook_draft_steps_draft ON finance.operation_playbook_draft_steps(draft_id);

-- Simulations
CREATE TABLE IF NOT EXISTS finance.operation_playbook_simulations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  draft_id UUID NOT NULL REFERENCES finance.operation_playbook_drafts(id) ON DELETE CASCADE,
  simulation_mode TEXT NOT NULL CHECK (simulation_mode IN ('sample', 'live_readonly')),
  context_payload JSONB DEFAULT '{}',
  result_payload JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'completed',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_playbook_simulations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_playbook_simulations" ON finance.operation_playbook_simulations;
CREATE POLICY "tenant_isolation_op_playbook_simulations"
  ON finance.operation_playbook_simulations FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_playbook_simulations_tenant ON finance.operation_playbook_simulations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_playbook_simulations_draft ON finance.operation_playbook_simulations(draft_id);
