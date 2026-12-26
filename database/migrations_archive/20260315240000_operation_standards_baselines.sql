-- P43u: Multi-Tenant Standards Baselines, Template Distribution & Controlled Ops Framework Propagation

-- Standards baselines (tenant_id optional for system/global baselines)
CREATE TABLE IF NOT EXISTS finance.operation_standards_baselines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  baseline_code TEXT NOT NULL,
  title TEXT NOT NULL,
  baseline_domain TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  version_label TEXT NOT NULL DEFAULT '1.0.0',
  payload JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_op_baselines_unique_tenant
  ON finance.operation_standards_baselines(tenant_id, baseline_code, version_label)
  WHERE tenant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_op_baselines_unique_global
  ON finance.operation_standards_baselines(baseline_code, version_label)
  WHERE tenant_id IS NULL;

ALTER TABLE finance.operation_standards_baselines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_standards_baselines" ON finance.operation_standards_baselines;
CREATE POLICY "tenant_isolation_op_standards_baselines"
  ON finance.operation_standards_baselines FOR ALL
  USING (
    tenant_id IS NULL
    OR tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID
  );

CREATE INDEX IF NOT EXISTS idx_op_standards_baselines_tenant ON finance.operation_standards_baselines(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_standards_baselines_domain ON finance.operation_standards_baselines(baseline_domain);
CREATE INDEX IF NOT EXISTS idx_op_standards_baselines_status ON finance.operation_standards_baselines(baseline_domain, status);

-- Baseline imports
CREATE TABLE IF NOT EXISTS finance.operation_baseline_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  baseline_id UUID NOT NULL REFERENCES finance.operation_standards_baselines(id) ON DELETE CASCADE,
  import_domain TEXT NOT NULL,
  import_status TEXT NOT NULL DEFAULT 'draft' CHECK (import_status IN ('draft', 'imported', 'diverged', 'incompatible', 'archived')),
  source_version_label TEXT NOT NULL,
  local_version_label TEXT,
  compatibility_summary JSONB DEFAULT '{}',
  imported_by UUID REFERENCES auth.users(id),
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_baseline_imports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_baseline_imports" ON finance.operation_baseline_imports;
CREATE POLICY "tenant_isolation_op_baseline_imports"
  ON finance.operation_baseline_imports FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_baseline_imports_tenant ON finance.operation_baseline_imports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_baseline_imports_baseline ON finance.operation_baseline_imports(baseline_id);
CREATE INDEX IF NOT EXISTS idx_op_baseline_imports_status ON finance.operation_baseline_imports(tenant_id, import_status);

-- Baseline divergence events
CREATE TABLE IF NOT EXISTS finance.operation_baseline_divergence_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  import_id UUID NOT NULL REFERENCES finance.operation_baseline_imports(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT,
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_baseline_divergence_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_baseline_divergence_events" ON finance.operation_baseline_divergence_events;
CREATE POLICY "tenant_isolation_op_baseline_divergence_events"
  ON finance.operation_baseline_divergence_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_baseline_divergence_tenant ON finance.operation_baseline_divergence_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_baseline_divergence_import ON finance.operation_baseline_divergence_events(import_id);
