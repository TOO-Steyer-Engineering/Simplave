-- P2.15: Assignment Automation Policies, Routing Presets & Triage Playbooks

-- 1) Assignment Automation Policy (tenant-scoped, 1 row per tenant)
CREATE TABLE IF NOT EXISTS legal.assignment_automation_policy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  automation_level text NOT NULL DEFAULT 'suggestion_only'
    CHECK (automation_level IN ('suggestion_only', 'allow_quick_assign', 'allow_preset_routing', 'auto_assign_disabled')),
  allow_quick_assign boolean NOT NULL DEFAULT false,
  allow_preset_routing boolean NOT NULL DEFAULT false,
  auto_assign_disabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_assignment_automation_policy_tenant
  ON legal.assignment_automation_policy(tenant_id);

ALTER TABLE legal.assignment_automation_policy ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignment_automation_policy_authenticated_select ON legal.assignment_automation_policy
  FOR SELECT TO authenticated USING (true);
CREATE POLICY assignment_automation_policy_authenticated_insert ON legal.assignment_automation_policy
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY assignment_automation_policy_authenticated_update ON legal.assignment_automation_policy
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY assignment_automation_policy_service_role_all ON legal.assignment_automation_policy
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE ON legal.assignment_automation_policy TO authenticated;
GRANT ALL ON legal.assignment_automation_policy TO service_role;

-- 2) Routing Presets (tenant + personal visibility)
CREATE TABLE IF NOT EXISTS legal.legal_queue_routing_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  visibility text NOT NULL CHECK (visibility IN ('personal', 'tenant')),
  config_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_queue_routing_presets_tenant
  ON legal.legal_queue_routing_presets(tenant_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_legal_queue_routing_presets_tenant_created_by
  ON legal.legal_queue_routing_presets(tenant_id, created_by);

ALTER TABLE legal.legal_queue_routing_presets ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_queue_routing_presets_authenticated_select ON legal.legal_queue_routing_presets
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_queue_routing_presets_authenticated_insert ON legal.legal_queue_routing_presets
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_queue_routing_presets_authenticated_update ON legal.legal_queue_routing_presets
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_queue_routing_presets_authenticated_delete ON legal.legal_queue_routing_presets
  FOR DELETE TO authenticated USING (true);
CREATE POLICY legal_queue_routing_presets_service_role_all ON legal.legal_queue_routing_presets
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON legal.legal_queue_routing_presets TO authenticated;
GRANT ALL ON legal.legal_queue_routing_presets TO service_role;

-- 3) Triage Playbooks (tenant + personal visibility)
CREATE TABLE IF NOT EXISTS legal.legal_triage_playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  visibility text NOT NULL CHECK (visibility IN ('personal', 'tenant')),
  config_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_triage_playbooks_tenant
  ON legal.legal_triage_playbooks(tenant_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_legal_triage_playbooks_tenant_created_by
  ON legal.legal_triage_playbooks(tenant_id, created_by);

ALTER TABLE legal.legal_triage_playbooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_triage_playbooks_authenticated_select ON legal.legal_triage_playbooks
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_triage_playbooks_authenticated_insert ON legal.legal_triage_playbooks
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_triage_playbooks_authenticated_update ON legal.legal_triage_playbooks
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY legal_triage_playbooks_authenticated_delete ON legal.legal_triage_playbooks
  FOR DELETE TO authenticated USING (true);
CREATE POLICY legal_triage_playbooks_service_role_all ON legal.legal_triage_playbooks
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON legal.legal_triage_playbooks TO authenticated;
GRANT ALL ON legal.legal_triage_playbooks TO service_role;

-- 4) Automation Events (audit for preset/playbook application)
CREATE TABLE IF NOT EXISTS legal.legal_automation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  preset_id uuid REFERENCES legal.legal_queue_routing_presets(id) ON DELETE SET NULL,
  playbook_id uuid REFERENCES legal.legal_triage_playbooks(id) ON DELETE SET NULL,
  resolution_id uuid REFERENCES legal.legal_compliance_resolutions(id) ON DELETE CASCADE,
  assignee_user_id uuid NULL,
  performed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  performed_at timestamptz NOT NULL DEFAULT now(),
  payload_json jsonb NULL
);

CREATE INDEX IF NOT EXISTS idx_legal_automation_events_tenant
  ON legal.legal_automation_events(tenant_id, performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_legal_automation_events_resolution
  ON legal.legal_automation_events(tenant_id, resolution_id, performed_at DESC);

ALTER TABLE legal.legal_automation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_automation_events_authenticated_select ON legal.legal_automation_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_automation_events_authenticated_insert ON legal.legal_automation_events
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_automation_events_service_role_all ON legal.legal_automation_events
  FOR ALL TO service_role USING (true);

GRANT SELECT, INSERT ON legal.legal_automation_events TO authenticated;
GRANT ALL ON legal.legal_automation_events TO service_role;
