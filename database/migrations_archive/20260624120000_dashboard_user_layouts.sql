-- Dashboard: persoenliches Widget-Layout pro User und Tenant (anpassbares Dashboard)
-- Muster: project_recent_views (user+tenant RLS, kein Permission-Gate). Ein Layout pro User/Tenant.

CREATE TABLE IF NOT EXISTS public.dashboard_user_layouts (
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dashboard_user_layouts_tenant_user
  ON public.dashboard_user_layouts (tenant_id, user_id);

DROP TRIGGER IF EXISTS set_updated_at_dashboard_user_layouts ON public.dashboard_user_layouts;
CREATE TRIGGER set_updated_at_dashboard_user_layouts
  BEFORE UPDATE ON public.dashboard_user_layouts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.dashboard_user_layouts TO authenticated;

ALTER TABLE public.dashboard_user_layouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dashboard_user_layouts_select ON public.dashboard_user_layouts;
CREATE POLICY dashboard_user_layouts_select ON public.dashboard_user_layouts
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS dashboard_user_layouts_insert ON public.dashboard_user_layouts;
CREATE POLICY dashboard_user_layouts_insert ON public.dashboard_user_layouts
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS dashboard_user_layouts_update ON public.dashboard_user_layouts;
CREATE POLICY dashboard_user_layouts_update ON public.dashboard_user_layouts
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS dashboard_user_layouts_delete ON public.dashboard_user_layouts;
CREATE POLICY dashboard_user_layouts_delete ON public.dashboard_user_layouts
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
