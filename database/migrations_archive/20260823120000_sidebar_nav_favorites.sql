-- Persönliche Sidebar-Favoriten pro User und Mandant (geordnete href-Liste).
-- Muster: dashboard_user_layouts (user+tenant RLS, kein Permission-Gate).

CREATE TABLE IF NOT EXISTS public.sidebar_nav_favorites (
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hrefs jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_sidebar_nav_favorites_tenant_user
  ON public.sidebar_nav_favorites (tenant_id, user_id);

DROP TRIGGER IF EXISTS set_updated_at_sidebar_nav_favorites ON public.sidebar_nav_favorites;
CREATE TRIGGER set_updated_at_sidebar_nav_favorites
  BEFORE UPDATE ON public.sidebar_nav_favorites
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sidebar_nav_favorites TO authenticated;

ALTER TABLE public.sidebar_nav_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sidebar_nav_favorites_select ON public.sidebar_nav_favorites;
CREATE POLICY sidebar_nav_favorites_select ON public.sidebar_nav_favorites
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS sidebar_nav_favorites_insert ON public.sidebar_nav_favorites;
CREATE POLICY sidebar_nav_favorites_insert ON public.sidebar_nav_favorites
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS sidebar_nav_favorites_update ON public.sidebar_nav_favorites;
CREATE POLICY sidebar_nav_favorites_update ON public.sidebar_nav_favorites
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS sidebar_nav_favorites_delete ON public.sidebar_nav_favorites;
CREATE POLICY sidebar_nav_favorites_delete ON public.sidebar_nav_favorites
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
