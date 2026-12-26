-- P43s: Operational Change Management, Rollout Controls & Safe Configuration Releases

-- Change packages
CREATE TABLE IF NOT EXISTS finance.operation_change_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  package_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved', 'scheduled', 'active', 'rolled_back', 'archived')),
  release_notes JSONB DEFAULT '{}',
  activation_window JSONB DEFAULT '{}',
  rollback_reference JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, package_code)
);

ALTER TABLE finance.operation_change_packages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_change_packages" ON finance.operation_change_packages;
CREATE POLICY "tenant_isolation_op_change_packages"
  ON finance.operation_change_packages FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_change_packages_tenant ON finance.operation_change_packages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_change_packages_status ON finance.operation_change_packages(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_change_packages_activation ON finance.operation_change_packages(tenant_id) WHERE status IN ('scheduled', 'active');

-- Change package items
CREATE TABLE IF NOT EXISTS finance.operation_change_package_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  package_id UUID NOT NULL REFERENCES finance.operation_change_packages(id) ON DELETE CASCADE,
  item_order INT NOT NULL DEFAULT 0,
  item_domain TEXT NOT NULL,
  item_reference_id TEXT,
  intended_change_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  validation_status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_change_package_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_change_package_items" ON finance.operation_change_package_items;
CREATE POLICY "tenant_isolation_op_change_package_items"
  ON finance.operation_change_package_items FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_change_package_items_tenant ON finance.operation_change_package_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_change_package_items_package ON finance.operation_change_package_items(package_id);

-- Change events (audit trail)
CREATE TABLE IF NOT EXISTS finance.operation_change_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  package_id UUID NOT NULL REFERENCES finance.operation_change_packages(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT,
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_change_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_change_events" ON finance.operation_change_events;
CREATE POLICY "tenant_isolation_op_change_events"
  ON finance.operation_change_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_change_events_tenant ON finance.operation_change_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_change_events_package ON finance.operation_change_events(package_id);
CREATE INDEX IF NOT EXISTS idx_op_change_events_created ON finance.operation_change_events(package_id, created_at DESC);
