-- P42o: Persistent operational state and history for document work items

CREATE TABLE IF NOT EXISTS finance.document_operational_state (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  exception_key TEXT,
  ack_state TEXT NOT NULL DEFAULT 'none' CHECK (ack_state IN ('none', 'acknowledged', 'snoozed', 'dismissed', 'manually_resolved', 'reopened')),
  snooze_until TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  dismissed_reason_code TEXT,
  manually_resolved_at TIMESTAMPTZ,
  reopened_at TIMESTAMPTZ,
  operator_note TEXT,
  last_changed_by UUID REFERENCES auth.users(id),
  last_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, document_type, document_id, work_item_key)
);

ALTER TABLE finance.document_operational_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_doc_op_state" ON finance.document_operational_state;
CREATE POLICY "tenant_isolation_doc_op_state"
  ON finance.document_operational_state FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_doc_op_state_tenant_doc
  ON finance.document_operational_state(tenant_id, document_type, document_id);

CREATE INDEX IF NOT EXISTS idx_doc_op_state_ack
  ON finance.document_operational_state(tenant_id, ack_state);

-- Operational history / event log
CREATE TABLE IF NOT EXISTS finance.document_operational_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  action_code TEXT NOT NULL,
  previous_state TEXT,
  next_state TEXT,
  actor_id UUID REFERENCES auth.users(id),
  actor_label TEXT,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.document_operational_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_doc_op_history" ON finance.document_operational_history;
CREATE POLICY "tenant_isolation_doc_op_history"
  ON finance.document_operational_history FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_doc_op_history_tenant_doc
  ON finance.document_operational_history(tenant_id, document_type, document_id);

CREATE INDEX IF NOT EXISTS idx_doc_op_history_created
  ON finance.document_operational_history(tenant_id, created_at DESC);
