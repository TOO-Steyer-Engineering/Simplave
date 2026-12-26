-- A11b — Finance Steering: tasking, acknowledgement and workflow (per user, per steering signal key).
-- Links to A9/A10 via rule_id, context_key, notification_context; audit trail for ownership transitions.

BEGIN;

CREATE TABLE IF NOT EXISTS public.finance_steering_workflow_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rule_id text NOT NULL,
  context_key text NOT NULL,
  notification_context text NOT NULL CHECK (notification_context IN ('overview', 'steering')),
  source_notification_id uuid REFERENCES public.hr_core_notifications(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'acknowledged', 'in_progress', 'completed', 'dismissed')
  ),
  assignee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at timestamptz,
  acknowledged_at timestamptz,
  acknowledged_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  completed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  dismissed_at timestamptz,
  dismissed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, rule_id, context_key)
);

CREATE INDEX IF NOT EXISTS idx_finance_steering_workflow_items_tenant_user
  ON public.finance_steering_workflow_items (tenant_id, user_id, rule_id);

CREATE TABLE IF NOT EXISTS public.finance_steering_workflow_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  workflow_item_id uuid NOT NULL REFERENCES public.finance_steering_workflow_items(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('create', 'acknowledge', 'assign', 'unassign', 'complete', 'dismiss')),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_steering_workflow_audit_item
  ON public.finance_steering_workflow_audit (workflow_item_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_finance_steering_workflow_items_updated_at ON public.finance_steering_workflow_items;
CREATE TRIGGER trg_finance_steering_workflow_items_updated_at
  BEFORE UPDATE ON public.finance_steering_workflow_items
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_core_set_updated_at();

ALTER TABLE public.finance_steering_workflow_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_steering_workflow_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_workflow_items_select ON public.finance_steering_workflow_items;
CREATE POLICY finance_steering_workflow_items_select
  ON public.finance_steering_workflow_items
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      user_id = auth.uid()
      OR assignee_user_id = auth.uid()
      OR public.has_permission('finance.manage')
    )
  );

DROP POLICY IF EXISTS finance_steering_workflow_items_insert ON public.finance_steering_workflow_items;
CREATE POLICY finance_steering_workflow_items_insert
  ON public.finance_steering_workflow_items
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND user_id = auth.uid()
  );

DROP POLICY IF EXISTS finance_steering_workflow_items_update ON public.finance_steering_workflow_items;
CREATE POLICY finance_steering_workflow_items_update
  ON public.finance_steering_workflow_items
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      user_id = auth.uid()
      OR assignee_user_id = auth.uid()
      OR public.has_permission('finance.manage')
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND (
      user_id = auth.uid()
      OR assignee_user_id = auth.uid()
      OR public.has_permission('finance.manage')
    )
  );

DROP POLICY IF EXISTS finance_steering_workflow_audit_select ON public.finance_steering_workflow_audit;
CREATE POLICY finance_steering_workflow_audit_select
  ON public.finance_steering_workflow_audit
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND EXISTS (
      SELECT 1
      FROM public.finance_steering_workflow_items w
      WHERE w.id = workflow_item_id
        AND w.tenant_id = public.current_tenant_id()
        AND (
          w.user_id = auth.uid()
          OR w.assignee_user_id = auth.uid()
          OR public.has_permission('finance.manage')
        )
    )
  );

DROP POLICY IF EXISTS finance_steering_workflow_audit_insert ON public.finance_steering_workflow_audit;
CREATE POLICY finance_steering_workflow_audit_insert
  ON public.finance_steering_workflow_audit
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND actor_user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.finance_steering_workflow_items w
      WHERE w.id = workflow_item_id
        AND w.tenant_id = public.current_tenant_id()
        AND (
          w.user_id = auth.uid()
          OR w.assignee_user_id = auth.uid()
          OR public.has_permission('finance.manage')
        )
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.finance_steering_workflow_items TO authenticated;
GRANT SELECT, INSERT ON public.finance_steering_workflow_audit TO authenticated;

COMMIT;
