-- P43e: Operator Productivity Automations, Assist Flows & Guided Work Acceleration

-- Assist flow templates
CREATE TABLE IF NOT EXISTS finance.operation_assist_flow_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  trigger_context JSONB DEFAULT '{}',
  recommended_actions JSONB DEFAULT '[]',
  prefill_payload JSONB DEFAULT '{}',
  bulk_allowed BOOLEAN NOT NULL DEFAULT false,
  governance_sensitive BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_assist_flow_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_assist_templates" ON finance.operation_assist_flow_templates;
CREATE POLICY "tenant_isolation_op_assist_templates"
  ON finance.operation_assist_flow_templates FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_assist_templates_tenant ON finance.operation_assist_flow_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_assist_templates_status ON finance.operation_assist_flow_templates(tenant_id, status);

-- Assist flow runs
CREATE TABLE IF NOT EXISTS finance.operation_assist_flow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  operation_id UUID,
  template_id UUID NOT NULL REFERENCES finance.operation_assist_flow_templates(id) ON DELETE CASCADE,
  run_status TEXT NOT NULL DEFAULT 'proposed' CHECK (run_status IN ('proposed', 'applied', 'skipped', 'blocked', 'cancelled')),
  launched_from TEXT NOT NULL DEFAULT 'single' CHECK (launched_from IN ('single', 'bulk', 'workspace', 'queue')),
  blocked_reason TEXT,
  applied_summary JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_assist_flow_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_assist_runs" ON finance.operation_assist_flow_runs;
CREATE POLICY "tenant_isolation_op_assist_runs"
  ON finance.operation_assist_flow_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_assist_runs_tenant ON finance.operation_assist_flow_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_assist_runs_template ON finance.operation_assist_flow_runs(template_id);
CREATE INDEX IF NOT EXISTS idx_op_assist_runs_document ON finance.operation_assist_flow_runs(tenant_id, document_id);

-- Assist flow run items
CREATE TABLE IF NOT EXISTS finance.operation_assist_flow_run_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES finance.operation_assist_flow_runs(id) ON DELETE CASCADE,
  item_order INTEGER NOT NULL DEFAULT 0,
  action_type TEXT NOT NULL,
  action_status TEXT NOT NULL DEFAULT 'pending' CHECK (action_status IN ('pending', 'applied', 'skipped', 'blocked', 'error')),
  prefill_snapshot JSONB DEFAULT '{}',
  execution_result JSONB DEFAULT '{}',
  executed_at TIMESTAMPTZ
);

ALTER TABLE finance.operation_assist_flow_run_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_assist_run_items" ON finance.operation_assist_flow_run_items;
CREATE POLICY "tenant_isolation_op_assist_run_items"
  ON finance.operation_assist_flow_run_items FOR ALL
  USING (
    run_id IN (
      SELECT id FROM finance.operation_assist_flow_runs
      WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID
    )
  );

CREATE INDEX IF NOT EXISTS idx_op_assist_run_items_run ON finance.operation_assist_flow_run_items(run_id);
