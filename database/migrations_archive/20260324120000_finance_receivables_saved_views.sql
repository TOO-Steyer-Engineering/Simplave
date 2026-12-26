-- Receivables: persönliche Saved Views (Plus-/Workflow-Assistenz), kanonische Filter-URLs
-- Kein Bezug zu finance.operation_saved_views (Dokument-Operations-Queue).

CREATE TABLE IF NOT EXISTS public.finance_receivables_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  surface text NOT NULL CHECK (surface IN ('plus_analytics', 'open_items')),
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_receivables_saved_views_owner_surface_name
  ON public.finance_receivables_saved_views (tenant_id, created_by, surface, lower(name));

CREATE INDEX IF NOT EXISTS idx_finance_receivables_saved_views_tenant_user_surface
  ON public.finance_receivables_saved_views (tenant_id, created_by, surface, updated_at DESC);

ALTER TABLE public.finance_receivables_saved_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_receivables_saved_views_select ON public.finance_receivables_saved_views;
CREATE POLICY finance_receivables_saved_views_select ON public.finance_receivables_saved_views
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_receivables_saved_views_insert ON public.finance_receivables_saved_views;
CREATE POLICY finance_receivables_saved_views_insert ON public.finance_receivables_saved_views
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_receivables_saved_views_update ON public.finance_receivables_saved_views;
CREATE POLICY finance_receivables_saved_views_update ON public.finance_receivables_saved_views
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

DROP POLICY IF EXISTS finance_receivables_saved_views_delete ON public.finance_receivables_saved_views;
CREATE POLICY finance_receivables_saved_views_delete ON public.finance_receivables_saved_views
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );
