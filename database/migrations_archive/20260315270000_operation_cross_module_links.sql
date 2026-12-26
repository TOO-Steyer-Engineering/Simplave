-- P43x: Cross-Module Operational Integration with Projects, HR & Finance Master Workflows

-- Cross-module links
CREATE TABLE IF NOT EXISTS finance.operation_cross_module_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id UUID,
  operation_id UUID,
  link_type TEXT NOT NULL CHECK (link_type IN ('project', 'hr', 'finance_master', 'customer', 'workflow', 'other')),
  external_reference_id TEXT NOT NULL,
  external_reference_code TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  summary_payload JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_cross_module_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_cross_module_links" ON finance.operation_cross_module_links;
CREATE POLICY "tenant_isolation_op_cross_module_links"
  ON finance.operation_cross_module_links FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_cross_module_links_tenant ON finance.operation_cross_module_links(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_cross_module_links_type ON finance.operation_cross_module_links(tenant_id, link_type);
CREATE INDEX IF NOT EXISTS idx_op_cross_module_links_status ON finance.operation_cross_module_links(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_cross_module_links_document ON finance.operation_cross_module_links(document_id) WHERE document_id IS NOT NULL;

-- Cross-module events
CREATE TABLE IF NOT EXISTS finance.operation_cross_module_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  link_id UUID NOT NULL REFERENCES finance.operation_cross_module_links(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT,
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_cross_module_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_cross_module_events" ON finance.operation_cross_module_events;
CREATE POLICY "tenant_isolation_op_cross_module_events"
  ON finance.operation_cross_module_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_cross_module_events_tenant ON finance.operation_cross_module_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_cross_module_events_link ON finance.operation_cross_module_events(link_id);
