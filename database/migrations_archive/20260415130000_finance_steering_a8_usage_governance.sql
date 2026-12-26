-- A8 — Observability, usage aggregates, governance flags (no automatic deletion).

ALTER TABLE public.finance_steering_org_presets
  ADD COLUMN IF NOT EXISTS usage_apply_count bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_last_applied_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS is_archive_candidate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archive_candidate_marked_at timestamptz NULL;

ALTER TABLE public.finance_steering_saved_views
  ADD COLUMN IF NOT EXISTS usage_apply_count bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_last_applied_at timestamptz NULL;

CREATE TABLE IF NOT EXISTS public.finance_steering_usage_rollups (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  handoff_dashboard_context_opens bigint NOT NULL DEFAULT 0,
  session_resume_count bigint NOT NULL DEFAULT 0,
  session_forget_count bigint NOT NULL DEFAULT 0,
  starter_preset_apply_count bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.finance_steering_usage_rollups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_usage_rollups_select ON public.finance_steering_usage_rollups;
CREATE POLICY finance_steering_usage_rollups_select ON public.finance_steering_usage_rollups
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_usage_rollups_insert ON public.finance_steering_usage_rollups;
CREATE POLICY finance_steering_usage_rollups_insert ON public.finance_steering_usage_rollups
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_usage_rollups_update ON public.finance_steering_usage_rollups;
CREATE POLICY finance_steering_usage_rollups_update ON public.finance_steering_usage_rollups
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE ON public.finance_steering_usage_rollups TO authenticated;
