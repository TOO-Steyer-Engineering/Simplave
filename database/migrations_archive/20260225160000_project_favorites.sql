-- MVP Projects: project_favorites (user-scoped, tenant-scoped)
-- data.favorites: Favorites Persistenz pro User

CREATE TABLE IF NOT EXISTS public.project_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, project_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_project_favorites_user_tenant
  ON public.project_favorites(user_id, tenant_id);

GRANT SELECT, INSERT, DELETE ON public.project_favorites TO authenticated;

ALTER TABLE public.project_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_favorites_select ON public.project_favorites;
CREATE POLICY project_favorites_select ON public.project_favorites
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_favorites_insert ON public.project_favorites;
CREATE POLICY project_favorites_insert ON public.project_favorites
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS project_favorites_delete ON public.project_favorites;
CREATE POLICY project_favorites_delete ON public.project_favorites
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
