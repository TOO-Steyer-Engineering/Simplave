-- P43m: Retention, Archiving, Lifecycle Closure & Controlled Operational Sunset

-- Retention policies
CREATE TABLE IF NOT EXISTS finance.operation_retention_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  target_scope TEXT NOT NULL,
  filters JSONB DEFAULT '{}',
  retention_days INTEGER,
  archive_after_days INTEGER,
  restore_window_days INTEGER,
  archive_summary_mode TEXT NOT NULL DEFAULT 'preserve',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_retention_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_retention_policies" ON finance.operation_retention_policies;
CREATE POLICY "tenant_isolation_op_retention_policies"
  ON finance.operation_retention_policies FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_retention_policies_tenant ON finance.operation_retention_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_retention_policies_status ON finance.operation_retention_policies(tenant_id, status);

-- Lifecycle records
CREATE TABLE IF NOT EXISTS finance.operation_lifecycle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  case_group_id UUID REFERENCES finance.operation_case_groups(id) ON DELETE SET NULL,
  lifecycle_state TEXT NOT NULL CHECK (lifecycle_state IN ('active', 'closing', 'archived', 'retained', 'restorable', 'purge_pending')),
  retention_policy_id UUID REFERENCES finance.operation_retention_policies(id) ON DELETE SET NULL,
  archived_at TIMESTAMPTZ,
  restore_until TIMESTAMPTZ,
  summary_payload JSONB DEFAULT '{}',
  changed_by UUID REFERENCES auth.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_op_lifecycle_records_doc_uq ON finance.operation_lifecycle_records(tenant_id, document_id) WHERE document_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_op_lifecycle_records_op_uq ON finance.operation_lifecycle_records(tenant_id, operation_id) WHERE operation_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_op_lifecycle_records_group_uq ON finance.operation_lifecycle_records(tenant_id, case_group_id) WHERE case_group_id IS NOT NULL;

ALTER TABLE finance.operation_lifecycle_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_lifecycle_records" ON finance.operation_lifecycle_records;
CREATE POLICY "tenant_isolation_op_lifecycle_records"
  ON finance.operation_lifecycle_records FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_lifecycle_records_tenant ON finance.operation_lifecycle_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_lifecycle_records_state ON finance.operation_lifecycle_records(tenant_id, lifecycle_state);
CREATE INDEX IF NOT EXISTS idx_op_lifecycle_records_restore_until ON finance.operation_lifecycle_records(restore_until) WHERE restore_until IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_op_lifecycle_records_document ON finance.operation_lifecycle_records(document_id) WHERE document_id IS NOT NULL;

-- Lifecycle events
CREATE TABLE IF NOT EXISTS finance.operation_lifecycle_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  lifecycle_record_id UUID NOT NULL REFERENCES finance.operation_lifecycle_records(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_lifecycle_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_lifecycle_events" ON finance.operation_lifecycle_events;
CREATE POLICY "tenant_isolation_op_lifecycle_events"
  ON finance.operation_lifecycle_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_lifecycle_events_tenant ON finance.operation_lifecycle_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_lifecycle_events_record ON finance.operation_lifecycle_events(lifecycle_record_id);
CREATE INDEX IF NOT EXISTS idx_op_lifecycle_events_created ON finance.operation_lifecycle_events(created_at);
