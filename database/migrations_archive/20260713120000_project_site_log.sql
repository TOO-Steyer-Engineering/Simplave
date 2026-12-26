-- Bautagebuch: Tageseinträge, 2D-Pläne, Gewerke/Phasen, Templates

INSERT INTO public.permissions (key, description) VALUES
  ('projects.sitelog.read', 'Read project site log (Bautagebuch)'),
  ('projects.sitelog.write', 'Write project site log entries'),
  ('projects.sitelog.manage', 'Manage site log plans and configuration'),
  ('sitelog.templates.manage', 'Manage site log trade/phase templates')
ON CONFLICT (key) DO NOTHING;

-- Assign to admin role in all tenants
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.name = 'admin'
  AND p.key IN (
    'projects.sitelog.read',
    'projects.sitelog.write',
    'projects.sitelog.manage',
    'sitelog.templates.manage'
  )
ON CONFLICT DO NOTHING;

-- site_manager / project_lead get read+write
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.name IN ('site_manager', 'project_lead')
  AND p.key IN ('projects.sitelog.read', 'projects.sitelog.write')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.project_site_log_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  weather text,
  events text,
  important_factors text,
  unforeseen_factors text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, project_id, log_date)
);

CREATE TABLE IF NOT EXISTS public.project_site_log_entry_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  entry_id uuid NOT NULL REFERENCES public.project_site_log_entries(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'project-site-log',
  file_name text NOT NULL,
  mime_type text,
  file_size_bytes bigint,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  file_path text NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'project-plans',
  mime_type text,
  kind text NOT NULL CHECK (kind IN ('image', 'pdf', 'dwg', 'dgn')),
  page_count int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_log_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  industry text NOT NULL,
  name text NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_log_template_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.site_log_templates(id) ON DELETE CASCADE,
  trade text NOT NULL,
  phase_name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.project_plan_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.project_plans(id) ON DELETE CASCADE,
  page int NOT NULL DEFAULT 1,
  geometry jsonb NOT NULL DEFAULT '{}'::jsonb,
  trade text,
  room text,
  label text,
  template_id uuid REFERENCES public.site_log_templates(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_trade_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.project_plan_sections(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done')),
  completed_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_log_entries_project ON public.project_site_log_entries(project_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_site_log_attachments_entry ON public.project_site_log_entry_attachments(entry_id);
CREATE INDEX IF NOT EXISTS idx_project_plans_project ON public.project_plans(project_id);
CREATE INDEX IF NOT EXISTS idx_plan_sections_plan ON public.project_plan_sections(plan_id);
CREATE INDEX IF NOT EXISTS idx_trade_phases_section ON public.project_trade_phases(section_id);

ALTER TABLE public.project_site_log_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_site_log_entry_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_plan_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_trade_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_log_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_log_template_phases ENABLE ROW LEVEL SECURITY;

-- Entries
CREATE POLICY site_log_entries_select ON public.project_site_log_entries FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'sitelog.read')
  );
CREATE POLICY site_log_entries_insert ON public.project_site_log_entries FOR INSERT
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'sitelog.write')
  );
CREATE POLICY site_log_entries_update ON public.project_site_log_entries FOR UPDATE
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'sitelog.write')
  );
CREATE POLICY site_log_entries_delete ON public.project_site_log_entries FOR DELETE
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'sitelog.write')
  );

-- Attachments (via entry project)
CREATE POLICY site_log_attachments_select ON public.project_site_log_entry_attachments FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_site_log_entries e
      WHERE e.id = entry_id
        AND public.can_access_project_capability(e.project_id, 'sitelog.read')
    )
  );
CREATE POLICY site_log_attachments_write ON public.project_site_log_entry_attachments FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_site_log_entries e
      WHERE e.id = entry_id
        AND public.can_access_project_capability(e.project_id, 'sitelog.write')
    )
  );

-- Plans
CREATE POLICY project_plans_select ON public.project_plans FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'sitelog.read')
  );
CREATE POLICY project_plans_write ON public.project_plans FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND public.can_access_project_capability(project_id, 'plan.manage')
  );

-- Sections
CREATE POLICY plan_sections_select ON public.project_plan_sections FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_plans pl
      WHERE pl.id = plan_id
        AND public.can_access_project_capability(pl.project_id, 'sitelog.read')
    )
  );
CREATE POLICY plan_sections_write ON public.project_plan_sections FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_plans pl
      WHERE pl.id = plan_id
        AND public.can_access_project_capability(pl.project_id, 'config.manage')
    )
  );

-- Trade phases
CREATE POLICY trade_phases_select ON public.project_trade_phases FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1
      FROM public.project_plan_sections s
      JOIN public.project_plans pl ON pl.id = s.plan_id
      WHERE s.id = section_id
        AND public.can_access_project_capability(pl.project_id, 'sitelog.read')
    )
  );
CREATE POLICY trade_phases_write ON public.project_trade_phases FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1
      FROM public.project_plan_sections s
      JOIN public.project_plans pl ON pl.id = s.plan_id
      WHERE s.id = section_id
        AND public.can_access_project_capability(pl.project_id, 'sitelog.write')
    )
  );

-- Templates: global (tenant_id IS NULL) readable by all; tenant templates by tenant
CREATE POLICY site_log_templates_select ON public.site_log_templates FOR SELECT
  USING (tenant_id IS NULL OR tenant_id = public.current_tenant_id());
CREATE POLICY site_log_templates_write ON public.site_log_templates FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('sitelog.templates.manage')
  );
CREATE POLICY site_log_template_phases_select ON public.site_log_template_phases FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.site_log_templates t
      WHERE t.id = template_id
        AND (t.tenant_id IS NULL OR t.tenant_id = public.current_tenant_id())
    )
  );
CREATE POLICY site_log_template_phases_write ON public.site_log_template_phases FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.site_log_templates t
      WHERE t.id = template_id
        AND t.tenant_id = public.current_tenant_id()
        AND public.has_permission('sitelog.templates.manage')
    )
  );
