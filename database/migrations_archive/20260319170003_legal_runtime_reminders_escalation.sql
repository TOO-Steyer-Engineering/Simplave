-- P2.3: Legal Runtime Reminders & Escalation – Run-Historie und Reminder-Marker
-- Spec: p2_3_escalation_tenant_reminders_operational_follow_up

-- Reminder-Run-Historie pro Tenant (idempotente Lauf-Nachvollziehbarkeit)
CREATE TABLE IF NOT EXISTS legal.legal_runtime_reminder_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_type text NOT NULL,                    -- 'reminder' | 'escalation_check'
  run_at timestamptz NOT NULL DEFAULT now(),
  reminders_created integer DEFAULT 0,
  jurisdiction_code text,
  document_kind text,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata jsonb
);

CREATE INDEX IF NOT EXISTS idx_legal_runtime_reminder_runs_tenant
  ON legal.legal_runtime_reminder_runs(tenant_id, run_at DESC);

ALTER TABLE legal.legal_runtime_reminder_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_runtime_reminder_runs_authenticated_select ON legal.legal_runtime_reminder_runs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_runtime_reminder_runs_authenticated_insert ON legal.legal_runtime_reminder_runs
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_runtime_reminder_runs_service_role_all ON legal.legal_runtime_reminder_runs
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_runtime_reminder_runs TO authenticated;
GRANT ALL ON legal.legal_runtime_reminder_runs TO service_role;

-- Reminder-Versand-Marker (idempotent: pro User/Version/Stufe nur einmal)
CREATE TABLE IF NOT EXISTS legal.legal_runtime_reminder_sent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_document_version_id uuid NOT NULL,
  user_id uuid NOT NULL,
  reminder_stage text NOT NULL,              -- 'first' | 'follow_up' | 'final'
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, legal_document_version_id, user_id, reminder_stage)
);

CREATE INDEX IF NOT EXISTS idx_legal_runtime_reminder_sent_tenant
  ON legal.legal_runtime_reminder_sent(tenant_id, sent_at DESC);

ALTER TABLE legal.legal_runtime_reminder_sent ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_runtime_reminder_sent_authenticated_select ON legal.legal_runtime_reminder_sent
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_runtime_reminder_sent_authenticated_insert ON legal.legal_runtime_reminder_sent
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_runtime_reminder_sent_service_role_all ON legal.legal_runtime_reminder_sent
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_runtime_reminder_sent TO authenticated;
GRANT ALL ON legal.legal_runtime_reminder_sent TO service_role;
