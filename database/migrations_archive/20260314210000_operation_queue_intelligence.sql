-- P43b: Queue, Inbox & Cockpit Intelligence with Saved Views, Capacity Signals & SLA Triage

-- Saved views
CREATE TABLE IF NOT EXISTS finance.operation_saved_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('user', 'role', 'team', 'global')),
  name TEXT NOT NULL,
  code TEXT,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'shared', 'global')),
  filters JSONB DEFAULT '{}',
  sort_config JSONB DEFAULT '{}',
  pin_config JSONB DEFAULT '{}',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_saved_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_saved_views" ON finance.operation_saved_views;
CREATE POLICY "tenant_isolation_op_saved_views"
  ON finance.operation_saved_views FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_saved_views_tenant ON finance.operation_saved_views(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_saved_views_scope ON finance.operation_saved_views(tenant_id, scope);
CREATE INDEX IF NOT EXISTS idx_op_saved_views_default ON finance.operation_saved_views(tenant_id) WHERE is_default = true;

-- Triage presets
CREATE TABLE IF NOT EXISTS finance.operation_triage_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  preset_type TEXT NOT NULL,
  filters JSONB DEFAULT '{}',
  sort_config JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  system_preset BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_triage_presets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_triage_presets" ON finance.operation_triage_presets;
CREATE POLICY "tenant_isolation_op_triage_presets"
  ON finance.operation_triage_presets FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_triage_presets_tenant ON finance.operation_triage_presets(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_triage_presets_status ON finance.operation_triage_presets(tenant_id, status);

-- Capacity snapshots
CREATE TABLE IF NOT EXISTS finance.operation_capacity_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_scope TEXT NOT NULL CHECK (snapshot_scope IN ('user', 'role', 'team')),
  reference_id UUID NOT NULL,
  snapshot_date DATE NOT NULL,
  metrics JSONB DEFAULT '{}',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_capacity_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_capacity_snapshots" ON finance.operation_capacity_snapshots;
CREATE POLICY "tenant_isolation_op_capacity_snapshots"
  ON finance.operation_capacity_snapshots FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_capacity_snapshots_tenant ON finance.operation_capacity_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_capacity_snapshots_scope ON finance.operation_capacity_snapshots(tenant_id, snapshot_scope, reference_id);
CREATE INDEX IF NOT EXISTS idx_op_capacity_snapshots_date ON finance.operation_capacity_snapshots(tenant_id, snapshot_date DESC);
