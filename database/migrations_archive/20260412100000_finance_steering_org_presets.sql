-- A6 — Organizational presets for Finance Steering single-view (tenant / team scope).
-- Separate table from personal finance_steering_saved_views; same JSON envelope { v: 1, query }.

CREATE TABLE IF NOT EXISTS public.finance_steering_org_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('tenant', 'team')),
  name text NOT NULL,
  query_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_archived boolean NOT NULL DEFAULT false,
  is_recommended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_steering_org_presets_active_name
  ON public.finance_steering_org_presets (tenant_id, scope, lower(name))
  WHERE NOT is_archived;

CREATE INDEX IF NOT EXISTS idx_finance_steering_org_presets_tenant_scope_updated
  ON public.finance_steering_org_presets (tenant_id, scope, updated_at DESC)
  WHERE NOT is_archived;

ALTER TABLE public.finance_steering_org_presets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_org_presets_select ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_select ON public.finance_steering_org_presets
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      NOT is_archived
      OR public.has_permission('finance.manage')
      OR (
        scope = 'team'
        AND created_by = auth.uid()
        AND (
          public.has_permission('finance.write')
          OR public.has_permission('finance.manage')
        )
      )
    )
  );

DROP POLICY IF EXISTS finance_steering_org_presets_insert_tenant ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_insert_tenant ON public.finance_steering_org_presets
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
    AND scope = 'tenant'
    AND public.has_permission('finance.manage')
  );

DROP POLICY IF EXISTS finance_steering_org_presets_insert_team ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_insert_team ON public.finance_steering_org_presets
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
    AND scope = 'team'
    AND (
      public.has_permission('finance.write')
      OR public.has_permission('finance.manage')
    )
  );

DROP POLICY IF EXISTS finance_steering_org_presets_update_tenant ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_update_tenant ON public.finance_steering_org_presets
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'tenant'
    AND public.has_finance_role()
    AND public.has_permission('finance.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND scope = 'tenant'
    AND public.has_finance_role()
    AND public.has_permission('finance.manage')
  );

DROP POLICY IF EXISTS finance_steering_org_presets_update_team ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_update_team ON public.finance_steering_org_presets
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'team'
    AND public.has_finance_role()
    AND (
      public.has_permission('finance.manage')
      OR (
        created_by = auth.uid()
        AND public.has_permission('finance.write')
      )
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND scope = 'team'
    AND public.has_finance_role()
    AND (
      public.has_permission('finance.manage')
      OR (
        created_by = auth.uid()
        AND public.has_permission('finance.write')
      )
    )
  );

DROP POLICY IF EXISTS finance_steering_org_presets_delete_tenant ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_delete_tenant ON public.finance_steering_org_presets
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'tenant'
    AND public.has_finance_role()
    AND public.has_permission('finance.manage')
  );

DROP POLICY IF EXISTS finance_steering_org_presets_delete_team ON public.finance_steering_org_presets;
CREATE POLICY finance_steering_org_presets_delete_team ON public.finance_steering_org_presets
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'team'
    AND public.has_finance_role()
    AND (
      public.has_permission('finance.manage')
      OR (
        created_by = auth.uid()
        AND public.has_permission('finance.write')
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_steering_org_presets TO authenticated;
