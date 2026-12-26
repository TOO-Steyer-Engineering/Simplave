-- P42r: Persistent assignment overrides and handoff state

CREATE TABLE IF NOT EXISTS finance.document_assignment_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  manual_owner TEXT,
  manual_assignee TEXT,
  manual_reviewer TEXT,
  manual_escalation_owner TEXT,
  manual_followup_owner TEXT,
  override_reason_code TEXT,
  override_mode TEXT NOT NULL DEFAULT 'none' CHECK (override_mode IN ('none', 'manual', 'handoff', 'cleared')),
  handoff_status TEXT DEFAULT 'none' CHECK (handoff_status IN ('none', 'pending', 'accepted', 'rejected', 'completed')),
  handoff_from_actor TEXT,
  handoff_to_actor TEXT,
  comment TEXT,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, document_type, document_id, work_item_key)
);

ALTER TABLE finance.document_assignment_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_doc_assign_overrides" ON finance.document_assignment_overrides;
CREATE POLICY "tenant_isolation_doc_assign_overrides"
  ON finance.document_assignment_overrides FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_doc_assign_overrides_tenant_doc
  ON finance.document_assignment_overrides(tenant_id, document_type, document_id);

-- Assignment mutation history
CREATE TABLE IF NOT EXISTS finance.document_assignment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  action_code TEXT NOT NULL,
  previous_assignment TEXT,
  next_assignment TEXT,
  actor_id UUID REFERENCES auth.users(id),
  actor_label TEXT,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.document_assignment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_doc_assign_history" ON finance.document_assignment_history;
CREATE POLICY "tenant_isolation_doc_assign_history"
  ON finance.document_assignment_history FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_doc_assign_history_tenant_doc
  ON finance.document_assignment_history(tenant_id, document_type, document_id);

CREATE INDEX IF NOT EXISTS idx_doc_assign_history_created
  ON finance.document_assignment_history(tenant_id, created_at DESC);
