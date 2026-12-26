-- P2.4: Legal Runtime Policy – Tenant-seitige Konfiguration für Reminder/Eskalation/Automation
-- Spec: p2_4_policy_controls_tenant_configuration_automation_readiness

CREATE TABLE IF NOT EXISTS legal.tenant_legal_runtime_policy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  reminder_enabled boolean NOT NULL DEFAULT true,
  reminder_stage_first boolean NOT NULL DEFAULT true,
  reminder_stage_follow_up boolean NOT NULL DEFAULT true,
  reminder_stage_final boolean NOT NULL DEFAULT true,
  reminder_cooldown_hours integer NOT NULL DEFAULT 1 CHECK (reminder_cooldown_hours >= 1 AND reminder_cooldown_hours <= 168),
  escalation_threshold_critical numeric(5,4) NOT NULL DEFAULT 0.5 CHECK (escalation_threshold_critical >= 0 AND escalation_threshold_critical <= 1),
  escalation_threshold_action_needed numeric(5,4) NOT NULL DEFAULT 0.75 CHECK (escalation_threshold_action_needed >= 0 AND escalation_threshold_action_needed <= 1),
  escalation_threshold_watch numeric(5,4) NOT NULL DEFAULT 0.9 CHECK (escalation_threshold_watch >= 0 AND escalation_threshold_watch <= 1),
  automation_enabled boolean NOT NULL DEFAULT false,
  automation_paused boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_runtime_policy_tenant
  ON legal.tenant_legal_runtime_policy(tenant_id);

ALTER TABLE legal.tenant_legal_runtime_policy ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_legal_runtime_policy_authenticated_select ON legal.tenant_legal_runtime_policy
  FOR SELECT TO authenticated USING (true);
CREATE POLICY tenant_legal_runtime_policy_authenticated_insert ON legal.tenant_legal_runtime_policy
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY tenant_legal_runtime_policy_authenticated_update ON legal.tenant_legal_runtime_policy
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY tenant_legal_runtime_policy_service_role_all ON legal.tenant_legal_runtime_policy
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.tenant_legal_runtime_policy TO authenticated;
GRANT ALL ON legal.tenant_legal_runtime_policy TO service_role;

-- Policy-Änderungs-Audit (Change Trace)
CREATE TABLE IF NOT EXISTS legal.tenant_legal_runtime_policy_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  field_changed text NOT NULL,
  old_value text,
  new_value text
);

CREATE INDEX IF NOT EXISTS idx_tenant_legal_runtime_policy_audit_tenant
  ON legal.tenant_legal_runtime_policy_audit(tenant_id, changed_at DESC);

ALTER TABLE legal.tenant_legal_runtime_policy_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_legal_runtime_policy_audit_authenticated_select ON legal.tenant_legal_runtime_policy_audit
  FOR SELECT TO authenticated USING (true);
CREATE POLICY tenant_legal_runtime_policy_audit_authenticated_insert ON legal.tenant_legal_runtime_policy_audit
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY tenant_legal_runtime_policy_audit_service_role_all ON legal.tenant_legal_runtime_policy_audit
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.tenant_legal_runtime_policy_audit TO authenticated;
GRANT ALL ON legal.tenant_legal_runtime_policy_audit TO service_role;
