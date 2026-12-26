-- P43g: Operational Communication Hub, Notification Consolidation & Response Tracking

-- Communication rules
CREATE TABLE IF NOT EXISTS finance.operation_communication_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  trigger_source TEXT NOT NULL,
  target_scope TEXT NOT NULL,
  channel_type TEXT NOT NULL,
  filters JSONB DEFAULT '{}',
  reminder_policy JSONB DEFAULT '{}',
  response_required BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_communication_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_comm_rules" ON finance.operation_communication_rules;
CREATE POLICY "tenant_isolation_op_comm_rules"
  ON finance.operation_communication_rules FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_comm_rules_tenant ON finance.operation_communication_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_comm_rules_status ON finance.operation_communication_rules(tenant_id, status);

-- Operation messages
CREATE TABLE IF NOT EXISTS finance.operation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  session_id UUID REFERENCES finance.operation_external_sessions(id) ON DELETE SET NULL,
  rule_id UUID REFERENCES finance.operation_communication_rules(id) ON DELETE SET NULL,
  message_type TEXT NOT NULL,
  channel_type TEXT NOT NULL,
  target_kind TEXT NOT NULL,
  target_reference TEXT,
  subject TEXT,
  body_payload JSONB DEFAULT '{}',
  message_status TEXT NOT NULL DEFAULT 'queued' CHECK (message_status IN ('queued', 'sent', 'delivered', 'responded', 'expired', 'cancelled', 'failed')),
  response_required BOOLEAN NOT NULL DEFAULT false,
  due_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ
);

ALTER TABLE finance.operation_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_messages" ON finance.operation_messages;
CREATE POLICY "tenant_isolation_op_messages"
  ON finance.operation_messages FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_messages_tenant ON finance.operation_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_messages_status ON finance.operation_messages(tenant_id, message_status);
CREATE INDEX IF NOT EXISTS idx_op_messages_document ON finance.operation_messages(document_id) WHERE document_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_op_messages_due ON finance.operation_messages(due_at) WHERE message_status IN ('queued', 'sent', 'delivered') AND response_required = true;

-- Message events (audit trail)
CREATE TABLE IF NOT EXISTS finance.operation_message_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES finance.operation_messages(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_message_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_message_events" ON finance.operation_message_events;
CREATE POLICY "tenant_isolation_op_message_events"
  ON finance.operation_message_events FOR ALL
  USING (
    message_id IN (
      SELECT id FROM finance.operation_messages
      WHERE tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID
    )
  );

CREATE INDEX IF NOT EXISTS idx_op_message_events_message ON finance.operation_message_events(message_id);
CREATE INDEX IF NOT EXISTS idx_op_message_events_created ON finance.operation_message_events(created_at);

-- Message responses
CREATE TABLE IF NOT EXISTS finance.operation_message_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES finance.operation_messages(id) ON DELETE CASCADE,
  response_type TEXT NOT NULL,
  response_payload JSONB DEFAULT '{}',
  response_note TEXT,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('internal', 'external', 'system')),
  actor_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_message_responses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_message_responses" ON finance.operation_message_responses;
CREATE POLICY "tenant_isolation_op_message_responses"
  ON finance.operation_message_responses FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_message_responses_tenant ON finance.operation_message_responses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_message_responses_message ON finance.operation_message_responses(message_id);
