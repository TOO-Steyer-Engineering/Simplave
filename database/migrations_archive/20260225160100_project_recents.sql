-- MVP Projects: project_recents (user-scoped, tenant-scoped)
-- data.recents: Recents Persistenz pro User, Upsert on open

CREATE TABLE IF NOT EXISTS public.project_recents (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  last_opened_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, project_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_project_recents_user_tenant
  ON public.project_recents(user_id, tenant_id);

GRANT SELECT, INSERT, UPDATE ON public.project_recents TO authenticated;

ALTER TABLE public.project_recents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_recents_select ON public.project_recents;
CREATE POLICY project_recents_select ON public.project_recents
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_recents_insert ON public.project_recents;
CREATE POLICY project_recents_insert ON public.project_recents
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_recents_update ON public.project_recents;
CREATE POLICY project_recents_update ON public.project_recents
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
