-- P43k: Cross-Document Dependency Graph, Multi-Case Coordination & Operational Group Resolution

-- Case groups
CREATE TABLE IF NOT EXISTS finance.operation_case_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  group_code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'resolved', 'archived')),
  coordination_type TEXT NOT NULL,
  summary JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, group_code)
);

ALTER TABLE finance.operation_case_groups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_case_groups" ON finance.operation_case_groups;
CREATE POLICY "tenant_isolation_op_case_groups"
  ON finance.operation_case_groups FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_case_groups_tenant ON finance.operation_case_groups(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_case_groups_status ON finance.operation_case_groups(tenant_id, status);

-- Case group items
CREATE TABLE IF NOT EXISTS finance.operation_case_group_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES finance.operation_case_groups(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  operation_id UUID,
  item_role TEXT NOT NULL DEFAULT 'dependent' CHECK (item_role IN ('primary', 'dependent', 'observer')),
  added_by UUID REFERENCES auth.users(id),
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, document_id)
);

ALTER TABLE finance.operation_case_group_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_case_group_items" ON finance.operation_case_group_items;
CREATE POLICY "tenant_isolation_op_case_group_items"
  ON finance.operation_case_group_items FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_case_group_items_tenant ON finance.operation_case_group_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_case_group_items_group ON finance.operation_case_group_items(group_id);
CREATE INDEX IF NOT EXISTS idx_op_case_group_items_document ON finance.operation_case_group_items(document_id);

-- Case dependencies
CREATE TABLE IF NOT EXISTS finance.operation_case_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_document_id TEXT NOT NULL,
  source_operation_id UUID,
  target_document_id TEXT NOT NULL,
  target_operation_id UUID,
  dependency_type TEXT NOT NULL,
  dependency_status TEXT NOT NULL DEFAULT 'open' CHECK (dependency_status IN ('open', 'satisfied', 'blocked', 'waived')),
  note TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, source_document_id, target_document_id, dependency_type)
);

ALTER TABLE finance.operation_case_dependencies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_case_dependencies" ON finance.operation_case_dependencies;
CREATE POLICY "tenant_isolation_op_case_dependencies"
  ON finance.operation_case_dependencies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_case_dependencies_tenant ON finance.operation_case_dependencies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_case_dependencies_source ON finance.operation_case_dependencies(source_document_id);
CREATE INDEX IF NOT EXISTS idx_op_case_dependencies_target ON finance.operation_case_dependencies(target_document_id);

-- Case group events
CREATE TABLE IF NOT EXISTS finance.operation_case_group_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES finance.operation_case_groups(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_case_group_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_case_group_events" ON finance.operation_case_group_events;
CREATE POLICY "tenant_isolation_op_case_group_events"
  ON finance.operation_case_group_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_case_group_events_tenant ON finance.operation_case_group_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_case_group_events_group ON finance.operation_case_group_events(group_id);
CREATE INDEX IF NOT EXISTS idx_op_case_group_events_created ON finance.operation_case_group_events(created_at);
