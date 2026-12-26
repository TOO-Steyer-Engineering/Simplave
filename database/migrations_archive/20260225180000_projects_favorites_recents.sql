-- P9-DB-01: Projects MVP – project_favorites + project_recent_views
-- Exact spec: project_favorites (ensure), project_recent_views (new, migrate from project_recents)

-- project_favorites: ensure default + indexes (may already exist from 20260225160000)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'project_favorites') THEN
    -- Add default if column exists and doesn't have it
    ALTER TABLE public.project_favorites
      ALTER COLUMN tenant_id SET DEFAULT public.current_tenant_id();
    -- Add index (tenant_id, project_id) if missing
    CREATE INDEX IF NOT EXISTS idx_project_favorites_tenant_project
      ON public.project_favorites(tenant_id, project_id);
  END IF;
END $$;

-- project_recent_views: new table (JSON spec name)
CREATE TABLE IF NOT EXISTS public.project_recent_views (
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id() REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  last_viewed_at timestamptz NOT NULL DEFAULT now(),
  views_count int NOT NULL DEFAULT 1,
  PRIMARY KEY (tenant_id, user_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_project_recent_views_user_time
  ON public.project_recent_views(tenant_id, user_id, last_viewed_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.project_recent_views TO authenticated;

ALTER TABLE public.project_recent_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_recent_views_select ON public.project_recent_views;
CREATE POLICY project_recent_views_select ON public.project_recent_views
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_recent_views_insert ON public.project_recent_views;
CREATE POLICY project_recent_views_insert ON public.project_recent_views
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_recent_views_update ON public.project_recent_views;
CREATE POLICY project_recent_views_update ON public.project_recent_views
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

-- Migrate data from project_recents to project_recent_views
INSERT INTO public.project_recent_views (tenant_id, user_id, project_id, last_viewed_at, views_count)
SELECT tenant_id, user_id, project_id, last_opened_at, 1
FROM public.project_recents
ON CONFLICT (tenant_id, user_id, project_id) DO NOTHING;

DROP TABLE IF EXISTS public.project_recents;
