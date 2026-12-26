-- A9 — Finance Steering watchlists: persisted observation views (same canonical query envelope as saved views).
-- Scope: personal (owner), tenant (finance.manage), team (finance.write/manage + creator).
-- RLS aligned with finance_steering_org_presets.

CREATE TABLE IF NOT EXISTS public.finance_steering_watchlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('personal', 'tenant', 'team')),
  name text NOT NULL,
  query_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_steering_watchlists_personal_name
  ON public.finance_steering_watchlists (tenant_id, created_by, lower(name))
  WHERE scope = 'personal' AND NOT is_archived;

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_steering_watchlists_tenant_name
  ON public.finance_steering_watchlists (tenant_id, lower(name))
  WHERE scope = 'tenant' AND NOT is_archived;

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_steering_watchlists_team_name
  ON public.finance_steering_watchlists (tenant_id, created_by, lower(name))
  WHERE scope = 'team' AND NOT is_archived;

CREATE INDEX IF NOT EXISTS idx_finance_steering_watchlists_tenant_scope_updated
  ON public.finance_steering_watchlists (tenant_id, scope, updated_at DESC)
  WHERE NOT is_archived;

ALTER TABLE public.finance_steering_watchlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_watchlists_select ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_select ON public.finance_steering_watchlists
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      (
        scope = 'personal'
        AND created_by = auth.uid()
      )
      OR (
        scope = 'tenant'
        AND (
          NOT is_archived
          OR public.has_permission('finance.manage')
        )
      )
      OR (
        scope = 'team'
        AND (
          NOT is_archived
          OR public.has_permission('finance.manage')
          OR (
            created_by = auth.uid()
            AND (
              public.has_permission('finance.write')
              OR public.has_permission('finance.manage')
            )
          )
        )
      )
    )
  );

DROP POLICY IF EXISTS finance_steering_watchlists_insert_personal ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_insert_personal ON public.finance_steering_watchlists
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
    AND scope = 'personal'
  );

DROP POLICY IF EXISTS finance_steering_watchlists_insert_tenant ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_insert_tenant ON public.finance_steering_watchlists
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND public.has_finance_role()
    AND scope = 'tenant'
    AND public.has_permission('finance.manage')
  );

DROP POLICY IF EXISTS finance_steering_watchlists_insert_team ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_insert_team ON public.finance_steering_watchlists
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

DROP POLICY IF EXISTS finance_steering_watchlists_update_personal ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_update_personal ON public.finance_steering_watchlists
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'personal'
    AND created_by = auth.uid()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND scope = 'personal'
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_watchlists_update_tenant ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_update_tenant ON public.finance_steering_watchlists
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

DROP POLICY IF EXISTS finance_steering_watchlists_update_team ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_update_team ON public.finance_steering_watchlists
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

DROP POLICY IF EXISTS finance_steering_watchlists_delete_personal ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_delete_personal ON public.finance_steering_watchlists
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'personal'
    AND created_by = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_watchlists_delete_tenant ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_delete_tenant ON public.finance_steering_watchlists
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND scope = 'tenant'
    AND public.has_finance_role()
    AND public.has_permission('finance.manage')
  );

DROP POLICY IF EXISTS finance_steering_watchlists_delete_team ON public.finance_steering_watchlists;
CREATE POLICY finance_steering_watchlists_delete_team ON public.finance_steering_watchlists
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

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_steering_watchlists TO authenticated;
