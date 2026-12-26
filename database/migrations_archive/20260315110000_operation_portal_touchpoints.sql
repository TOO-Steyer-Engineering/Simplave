-- P43h: Customer/Vendor Portal Touchpoints, Controlled Status Exchange & External Follow-up Views

-- Portal touchpoints
CREATE TABLE IF NOT EXISTS finance.operation_portal_touchpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  operation_id UUID,
  portal_code TEXT NOT NULL,
  portal_type TEXT NOT NULL CHECK (portal_type IN ('customer', 'vendor', 'partner', 'other')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'expired', 'revoked', 'closed')),
  visible_statuses JSONB DEFAULT '[]',
  allowed_actions JSONB DEFAULT '[]',
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, portal_code)
);

ALTER TABLE finance.operation_portal_touchpoints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_portal_touchpoints" ON finance.operation_portal_touchpoints;
CREATE POLICY "tenant_isolation_op_portal_touchpoints"
  ON finance.operation_portal_touchpoints FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_portal_touchpoints_tenant ON finance.operation_portal_touchpoints(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_portal_touchpoints_code ON finance.operation_portal_touchpoints(tenant_id, portal_code);
CREATE INDEX IF NOT EXISTS idx_op_portal_touchpoints_status ON finance.operation_portal_touchpoints(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_portal_touchpoints_expires ON finance.operation_portal_touchpoints(expires_at) WHERE status = 'active';

-- Portal threads
CREATE TABLE IF NOT EXISTS finance.operation_portal_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  touchpoint_id UUID NOT NULL REFERENCES finance.operation_portal_touchpoints(id) ON DELETE CASCADE,
  thread_type TEXT NOT NULL,
  subject TEXT,
  thread_status TEXT NOT NULL DEFAULT 'open' CHECK (thread_status IN ('open', 'waiting_external', 'waiting_internal', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_portal_threads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_portal_threads" ON finance.operation_portal_threads;
CREATE POLICY "tenant_isolation_op_portal_threads"
  ON finance.operation_portal_threads FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_portal_threads_tenant ON finance.operation_portal_threads(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_portal_threads_touchpoint ON finance.operation_portal_threads(touchpoint_id);

-- Portal messages
CREATE TABLE IF NOT EXISTS finance.operation_portal_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES finance.operation_portal_threads(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_label TEXT,
  body_payload JSONB DEFAULT '{}',
  message_status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_portal_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_portal_messages" ON finance.operation_portal_messages;
CREATE POLICY "tenant_isolation_op_portal_messages"
  ON finance.operation_portal_messages FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_portal_messages_tenant ON finance.operation_portal_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_portal_messages_thread ON finance.operation_portal_messages(thread_id);

-- Portal artifacts
CREATE TABLE IF NOT EXISTS finance.operation_portal_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  touchpoint_id UUID NOT NULL REFERENCES finance.operation_portal_touchpoints(id) ON DELETE CASCADE,
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('evidence', 'request', 'status_snapshot', 'attachment')),
  reference_payload JSONB DEFAULT '{}',
  visibility_scope TEXT NOT NULL DEFAULT 'external',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_portal_artifacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_portal_artifacts" ON finance.operation_portal_artifacts;
CREATE POLICY "tenant_isolation_op_portal_artifacts"
  ON finance.operation_portal_artifacts FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_portal_artifacts_tenant ON finance.operation_portal_artifacts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_portal_artifacts_touchpoint ON finance.operation_portal_artifacts(touchpoint_id);

-- RPC for external portal access by code
CREATE OR REPLACE FUNCTION finance.get_portal_touchpoint_by_code(p_portal_code TEXT)
RETURNS SETOF finance.operation_portal_touchpoints
LANGUAGE sql
SECURITY DEFINER
SET search_path = finance, public
AS $$
  SELECT * FROM finance.operation_portal_touchpoints
  WHERE portal_code = p_portal_code
    AND status IN ('active', 'paused')
    AND (expires_at IS NULL OR expires_at > now());
$$;
