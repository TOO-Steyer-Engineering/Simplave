-- P43l: Executive Operational Oversight, Portfolio-Level Health & Cross-Tenant Safe Reporting Views

-- Portfolio snapshots
CREATE TABLE IF NOT EXISTS finance.operation_portfolio_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_scope TEXT NOT NULL,
  period_type TEXT NOT NULL,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  payload JSONB DEFAULT '{}',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_portfolio_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_portfolio_snapshots" ON finance.operation_portfolio_snapshots;
CREATE POLICY "tenant_isolation_op_portfolio_snapshots"
  ON finance.operation_portfolio_snapshots FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_portfolio_snapshots_tenant ON finance.operation_portfolio_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_portfolio_snapshots_period ON finance.operation_portfolio_snapshots(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_op_portfolio_snapshots_generated ON finance.operation_portfolio_snapshots(generated_at DESC);

-- Executive report runs
CREATE TABLE IF NOT EXISTS finance.operation_executive_report_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  report_scope TEXT NOT NULL,
  filters JSONB DEFAULT '{}',
  result_payload JSONB DEFAULT '{}',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE finance.operation_executive_report_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_executive_reports" ON finance.operation_executive_report_runs;
CREATE POLICY "tenant_isolation_op_executive_reports"
  ON finance.operation_executive_report_runs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_executive_reports_tenant ON finance.operation_executive_report_runs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_executive_reports_generated ON finance.operation_executive_report_runs(generated_at DESC);
