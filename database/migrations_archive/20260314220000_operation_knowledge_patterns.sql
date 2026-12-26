-- P43c: Operational Knowledge Capture, Resolution Patterns & Continuous Learning

-- Resolution patterns
CREATE TABLE IF NOT EXISTS finance.operation_resolution_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  document_type_filter TEXT,
  operation_type_filter TEXT,
  severity_filter TEXT,
  compliance_filter TEXT,
  context_filter TEXT,
  summary TEXT,
  guidance_markdown TEXT,
  guidance_payload JSONB DEFAULT '{}',
  linked_playbook_id UUID,
  linked_review_action_id UUID,
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

ALTER TABLE finance.operation_resolution_patterns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_resolution_patterns" ON finance.operation_resolution_patterns;
CREATE POLICY "tenant_isolation_op_resolution_patterns"
  ON finance.operation_resolution_patterns FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_resolution_patterns_tenant ON finance.operation_resolution_patterns(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_resolution_patterns_status ON finance.operation_resolution_patterns(tenant_id, status);

-- Lessons learned
CREATE TABLE IF NOT EXISTS finance.operation_lessons_learned (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('review', 'incident', 'escalation', 'playbook', 'other')),
  source_reference_id UUID,
  title TEXT NOT NULL,
  summary TEXT,
  root_cause_category TEXT,
  impact_level TEXT,
  recommendation_summary TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_lessons_learned ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_lessons" ON finance.operation_lessons_learned;
CREATE POLICY "tenant_isolation_op_lessons"
  ON finance.operation_lessons_learned FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_lessons_tenant ON finance.operation_lessons_learned(tenant_id);
CREATE INDEX IF NOT EXISTS idx_op_lessons_source ON finance.operation_lessons_learned(tenant_id, source_type);

-- Guidance links
CREATE TABLE IF NOT EXISTS finance.operation_guidance_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pattern_id UUID NOT NULL REFERENCES finance.operation_resolution_patterns(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_reference_id UUID NOT NULL,
  link_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_guidance_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_guidance_links" ON finance.operation_guidance_links;
CREATE POLICY "tenant_isolation_op_guidance_links"
  ON finance.operation_guidance_links FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_guidance_links_pattern ON finance.operation_guidance_links(pattern_id);
CREATE INDEX IF NOT EXISTS idx_op_guidance_links_target ON finance.operation_guidance_links(tenant_id, target_type, target_reference_id);

-- Guidance feedback
CREATE TABLE IF NOT EXISTS finance.operation_guidance_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pattern_id UUID NOT NULL REFERENCES finance.operation_resolution_patterns(id) ON DELETE CASCADE,
  document_id TEXT,
  operation_id UUID,
  usefulness_rating INT CHECK (usefulness_rating >= 1 AND usefulness_rating <= 5),
  applied_flag BOOLEAN DEFAULT false,
  feedback_note TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE finance.operation_guidance_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_op_guidance_feedback" ON finance.operation_guidance_feedback;
CREATE POLICY "tenant_isolation_op_guidance_feedback"
  ON finance.operation_guidance_feedback FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_op_guidance_feedback_pattern ON finance.operation_guidance_feedback(pattern_id);
