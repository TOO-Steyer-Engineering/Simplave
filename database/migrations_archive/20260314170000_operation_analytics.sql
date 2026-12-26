-- P42w: Analytics snapshots, review sessions, and improvement actions

-- Analytics snapshots
CREATE TABLE IF NOT EXISTS finance.operation_analytics_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly', 'custom')),
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'archived')),
  metrics JSONB NOT NULL DEFAULT '{}',
  generated_by UUID REFERENCES auth.users(id),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, period_type, period_start)
);

ALTER TABLE finance.operation_analytics_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_analytics" ON finance.operation_analytics_snapshots;
CREATE POLICY "tenant_isolation_op_analytics"
  ON finance.operation_analytics_snapshots FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_analytics_tenant ON finance.operation_analytics_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_analytics_period ON finance.operation_analytics_snapshots(tenant_id, period_type, period_start);
CREATE INDEX IF NOT EXISTS idx_op_analytics_created ON finance.operation_analytics_snapshots(tenant_id, created_at DESC);

-- Review sessions
CREATE TABLE IF NOT EXISTS finance.operation_review_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  period_type TEXT NOT NULL,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  snapshot_ids JSONB DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'closed')),
  summary TEXT,
  participants JSONB DEFAULT '[]',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);

ALTER TABLE finance.operation_review_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_reviews" ON finance.operation_review_sessions;
CREATE POLICY "tenant_isolation_op_reviews"
  ON finance.operation_review_sessions FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_reviews_tenant ON finance.operation_review_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_reviews_period ON finance.operation_review_sessions(tenant_id, period_start);

-- Review findings
CREATE TABLE IF NOT EXISTS finance.operation_review_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES finance.operation_review_sessions(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  linked_document_id TEXT,
  linked_document_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_review_findings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_findings" ON finance.operation_review_findings;
CREATE POLICY "tenant_isolation_op_findings"
  ON finance.operation_review_findings FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_findings_session ON finance.operation_review_findings(session_id);

-- Review actions (improvement tracking)
CREATE TABLE IF NOT EXISTS finance.operation_review_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES finance.operation_review_sessions(id) ON DELETE CASCADE,
  finding_id UUID REFERENCES finance.operation_review_findings(id),
  title TEXT NOT NULL,
  description TEXT,
  owner_label TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_review_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_actions" ON finance.operation_review_actions;
CREATE POLICY "tenant_isolation_op_actions"
  ON finance.operation_review_actions FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_actions_session ON finance.operation_review_actions(session_id);
CREATE INDEX IF NOT EXISTS idx_op_actions_status ON finance.operation_review_actions(tenant_id, status);
