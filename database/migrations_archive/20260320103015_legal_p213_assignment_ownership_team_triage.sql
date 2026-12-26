-- P2.13: Assignment, Ownership & Team Triage

CREATE TABLE IF NOT EXISTS legal.legal_queue_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  resolution_id uuid NOT NULL REFERENCES legal.legal_compliance_resolutions(id) ON DELETE CASCADE,
  assignee_user_id uuid NULL,
  team_key text NULL,
  assignment_note text NULL,
  assigned_by uuid NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, resolution_id)
);

CREATE INDEX IF NOT EXISTS idx_legal_queue_assignments_tenant_assignee
  ON legal.legal_queue_assignments (tenant_id, assignee_user_id, assigned_at DESC);

CREATE INDEX IF NOT EXISTS idx_legal_queue_assignments_tenant_team
  ON legal.legal_queue_assignments (tenant_id, team_key);

CREATE TABLE IF NOT EXISTS legal.legal_queue_assignment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  resolution_id uuid NOT NULL REFERENCES legal.legal_compliance_resolutions(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  from_assignee_user_id uuid NULL,
  to_assignee_user_id uuid NULL,
  from_team_key text NULL,
  to_team_key text NULL,
  assignment_note text NULL,
  performed_by uuid NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_queue_assignment_events_tenant_resolution
  ON legal.legal_queue_assignment_events (tenant_id, resolution_id, performed_at DESC);

