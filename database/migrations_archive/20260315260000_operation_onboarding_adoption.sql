-- P43w: Tenant Onboarding, Adoption Tracking & Ops Standards Enablement Journey

-- Onboarding programs
CREATE TABLE IF NOT EXISTS finance.operation_onboarding_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed', 'archived')),
  scope JSONB DEFAULT '{}',
  milestone_config JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, program_code)
);

ALTER TABLE finance.operation_onboarding_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_onboarding_programs" ON finance.operation_onboarding_programs;
CREATE POLICY "tenant_isolation_op_onboarding_programs"
  ON finance.operation_onboarding_programs FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_onboarding_programs_tenant ON finance.operation_onboarding_programs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_onboarding_programs_status ON finance.operation_onboarding_programs(tenant_id, status);

-- Adoption milestones
CREATE TABLE IF NOT EXISTS finance.operation_adoption_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES finance.operation_onboarding_programs(id) ON DELETE CASCADE,
  milestone_order INT NOT NULL DEFAULT 0,
  milestone_code TEXT NOT NULL,
  milestone_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked', 'skipped')),
  requirement_config JSONB DEFAULT '{}',
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_adoption_milestones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_adoption_milestones" ON finance.operation_adoption_milestones;
CREATE POLICY "tenant_isolation_op_adoption_milestones"
  ON finance.operation_adoption_milestones FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_adoption_milestones_tenant ON finance.operation_adoption_milestones(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_adoption_milestones_program ON finance.operation_adoption_milestones(program_id);
CREATE INDEX IF NOT EXISTS idx_op_adoption_milestones_status ON finance.operation_adoption_milestones(program_id, status);

-- Adoption checkpoints
CREATE TABLE IF NOT EXISTS finance.operation_adoption_checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES finance.operation_onboarding_programs(id) ON DELETE CASCADE,
  checkpoint_type TEXT NOT NULL,
  checkpoint_status TEXT NOT NULL CHECK (checkpoint_status IN ('missing', 'partial', 'ready', 'certified')),
  source_reference JSONB DEFAULT '{}',
  summary_payload JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_adoption_checkpoints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_adoption_checkpoints" ON finance.operation_adoption_checkpoints;
CREATE POLICY "tenant_isolation_op_adoption_checkpoints"
  ON finance.operation_adoption_checkpoints FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_adoption_checkpoints_tenant ON finance.operation_adoption_checkpoints(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_adoption_checkpoints_program ON finance.operation_adoption_checkpoints(program_id);
CREATE INDEX IF NOT EXISTS idx_op_adoption_checkpoints_status ON finance.operation_adoption_checkpoints(program_id, checkpoint_status);

-- Adoption events
CREATE TABLE IF NOT EXISTS finance.operation_adoption_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES finance.operation_onboarding_programs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  actor_type TEXT,
  actor_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_adoption_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_adoption_events" ON finance.operation_adoption_events;
CREATE POLICY "tenant_isolation_op_adoption_events"
  ON finance.operation_adoption_events FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_adoption_events_tenant ON finance.operation_adoption_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_adoption_events_program ON finance.operation_adoption_events(program_id);
