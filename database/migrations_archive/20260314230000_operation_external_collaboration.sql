-- P43d: External Collaboration, Controlled External Touchpoints & Secure Resolution Exchange

-- External collaboration sessions
CREATE TABLE IF NOT EXISTS finance.operation_external_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  operation_id UUID,
  session_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'responded', 'expired', 'revoked', 'closed')),
  external_party_name TEXT,
  external_party_email TEXT,
  scope_type TEXT NOT NULL,
  allowed_actions JSONB DEFAULT '[]',
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_accessed_at TIMESTAMPTZ,
  UNIQUE (tenant_id, session_code)
);

ALTER TABLE finance.operation_external_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_external_sessions" ON finance.operation_external_sessions;
CREATE POLICY "tenant_isolation_op_external_sessions"
  ON finance.operation_external_sessions FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_external_sessions_tenant ON finance.operation_external_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_external_sessions_code ON finance.operation_external_sessions(tenant_id, session_code);
CREATE INDEX IF NOT EXISTS idx_op_external_sessions_status ON finance.operation_external_sessions(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_op_external_sessions_expires ON finance.operation_external_sessions(expires_at) WHERE status = 'active';

-- External session events (audit trail)
CREATE TABLE IF NOT EXISTS finance.operation_external_session_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES finance.operation_external_sessions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('opened', 'viewed', 'responded', 'evidence_uploaded', 'expired', 'revoked', 'closed')),
  payload JSONB DEFAULT '{}',
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_external_session_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_external_events" ON finance.operation_external_session_events;
CREATE POLICY "tenant_isolation_op_external_events"
  ON finance.operation_external_session_events FOR ALL
  USING (
    session_id IN (
      SELECT id FROM finance.operation_external_sessions
      WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID
    )
  );

CREATE INDEX IF NOT EXISTS idx_op_external_events_session ON finance.operation_external_session_events(session_id);
CREATE INDEX IF NOT EXISTS idx_op_external_events_created ON finance.operation_external_session_events(created_at);

-- External evidence
CREATE TABLE IF NOT EXISTS finance.operation_external_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES finance.operation_external_sessions(id) ON DELETE CASCADE,
  execution_step_id UUID,
  attachment_reference TEXT NOT NULL,
  note_text TEXT,
  evidence_status TEXT NOT NULL DEFAULT 'pending' CHECK (evidence_status IN ('pending', 'verified', 'rejected')),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_external_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_external_evidence" ON finance.operation_external_evidence;
CREATE POLICY "tenant_isolation_op_external_evidence"
  ON finance.operation_external_evidence FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_external_evidence_tenant ON finance.operation_external_evidence(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_external_evidence_session ON finance.operation_external_evidence(session_id);

-- RPC for external access by session code (bypasses RLS for code-based lookup)
CREATE OR REPLACE FUNCTION finance.get_external_session_by_code(p_session_code TEXT)
RETURNS SETOF finance.operation_external_sessions
LANGUAGE sql
SECURITY DEFINER
SET search_path = finance, public
AS $$
  SELECT * FROM finance.operation_external_sessions
  WHERE session_code = p_session_code
    AND status IN ('active', 'responded')
    AND expires_at > now();
$$;
