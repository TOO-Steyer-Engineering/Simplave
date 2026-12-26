-- Finance overview / steering: persönliche Einklapp-Zustände pro Panel (User + Tenant)

CREATE TABLE IF NOT EXISTS public.finance_user_panel_prefs (
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  panel_prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_finance_user_panel_prefs_tenant_user
  ON public.finance_user_panel_prefs (tenant_id, user_id);

DROP TRIGGER IF EXISTS set_updated_at_finance_user_panel_prefs ON public.finance_user_panel_prefs;
CREATE TRIGGER set_updated_at_finance_user_panel_prefs
  BEFORE UPDATE ON public.finance_user_panel_prefs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_user_panel_prefs TO authenticated;

ALTER TABLE public.finance_user_panel_prefs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_user_panel_prefs_select ON public.finance_user_panel_prefs;
CREATE POLICY finance_user_panel_prefs_select ON public.finance_user_panel_prefs
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS finance_user_panel_prefs_insert ON public.finance_user_panel_prefs;
CREATE POLICY finance_user_panel_prefs_insert ON public.finance_user_panel_prefs
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS finance_user_panel_prefs_update ON public.finance_user_panel_prefs;
CREATE POLICY finance_user_panel_prefs_update ON public.finance_user_panel_prefs
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS finance_user_panel_prefs_delete ON public.finance_user_panel_prefs;
CREATE POLICY finance_user_panel_prefs_delete ON public.finance_user_panel_prefs
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
