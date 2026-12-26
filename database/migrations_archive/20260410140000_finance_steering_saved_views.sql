-- Finance steering single-view: personal saved views (canonical query envelope only).
-- RLS: tenant + owner + finance role (aligned with finance_receivables_saved_views).

CREATE TABLE IF NOT EXISTS public.finance_steering_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  query_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_steering_saved_views_owner_name
  ON public.finance_steering_saved_views (tenant_id, created_by, lower(name));

CREATE INDEX IF NOT EXISTS idx_finance_steering_saved_views_tenant_user_updated
  ON public.finance_steering_saved_views (tenant_id, created_by, updated_at DESC);

ALTER TABLE public.finance_steering_saved_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_saved_views_select ON public.finance_steering_saved_views;
CREATE POLICY finance_steering_saved_views_select ON public.finance_steering_saved_views
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_saved_views_insert ON public.finance_steering_saved_views;
CREATE POLICY finance_steering_saved_views_insert ON public.finance_steering_saved_views
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_saved_views_update ON public.finance_steering_saved_views;
CREATE POLICY finance_steering_saved_views_update ON public.finance_steering_saved_views
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_saved_views_delete ON public.finance_steering_saved_views;
CREATE POLICY finance_steering_saved_views_delete ON public.finance_steering_saved_views
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );
