-- P43j: Policy Administration Console, Rules Governance UX & Cross-Subsystem Configuration Integrity

-- Rule integrity checks
CREATE TABLE IF NOT EXISTS finance.operation_rule_integrity_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  check_scope TEXT NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary JSONB DEFAULT '{}',
  issue_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('running', 'completed', 'failed')),
  created_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_rule_integrity_checks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_rule_integrity" ON finance.operation_rule_integrity_checks;
CREATE POLICY "tenant_isolation_op_rule_integrity"
  ON finance.operation_rule_integrity_checks FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_rule_integrity_tenant ON finance.operation_rule_integrity_checks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_rule_integrity_executed ON finance.operation_rule_integrity_checks(executed_at DESC);

-- Rule change log
CREATE TABLE IF NOT EXISTS finance.operation_rule_change_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  rule_domain TEXT NOT NULL,
  rule_reference_id TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('created', 'updated', 'archived', 'deleted')),
  change_summary JSONB DEFAULT '{}',
  changed_by UUID REFERENCES auth.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_rule_change_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_rule_change_log" ON finance.operation_rule_change_log;
CREATE POLICY "tenant_isolation_op_rule_change_log"
  ON finance.operation_rule_change_log FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_rule_change_log_tenant ON finance.operation_rule_change_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_rule_change_log_changed ON finance.operation_rule_change_log(changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_op_rule_change_log_domain ON finance.operation_rule_change_log(tenant_id, rule_domain);
