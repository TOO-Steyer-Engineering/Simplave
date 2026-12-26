-- P42z: Final Hardening, Unified Ops Audit/Export, Reporting Consolidation

-- Audit exports
CREATE TABLE IF NOT EXISTS finance.operation_audit_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  export_scope TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id),
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  filters JSONB DEFAULT '{}',
  payload JSONB DEFAULT '{}',
  file_reference TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'partial'))
);

ALTER TABLE finance.operation_audit_exports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_audit_exports" ON finance.operation_audit_exports;
CREATE POLICY "tenant_isolation_op_audit_exports"
  ON finance.operation_audit_exports FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_audit_exports_tenant ON finance.operation_audit_exports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_audit_exports_generated ON finance.operation_audit_exports(tenant_id, generated_at DESC);

-- Integrity checks
CREATE TABLE IF NOT EXISTS finance.operation_integrity_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  check_scope TEXT NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary JSONB DEFAULT '{}',
  issue_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'failed', 'partial'))
);

ALTER TABLE finance.operation_integrity_checks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_integrity_checks" ON finance.operation_integrity_checks;
CREATE POLICY "tenant_isolation_op_integrity_checks"
  ON finance.operation_integrity_checks FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_integrity_checks_tenant ON finance.operation_integrity_checks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_integrity_checks_executed ON finance.operation_integrity_checks(tenant_id, executed_at DESC);
