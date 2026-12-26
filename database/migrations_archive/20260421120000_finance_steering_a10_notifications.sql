-- A10 — Finance Steering in-app notifications: suppression ledger + optional payload on hr_core_notifications.
-- Delivery uses service role from application code; RLS on suppression is read-only for own rows.

ALTER TABLE public.hr_core_notifications
  ADD COLUMN IF NOT EXISTS payload jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_hr_core_notifications_source_type_created
  ON public.hr_core_notifications (user_id, source_type, created_at DESC)
  WHERE NOT is_archived;

CREATE TABLE IF NOT EXISTS public.finance_steering_notification_suppression (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rule_id text NOT NULL,
  context_key text NOT NULL,
  last_delivered_at timestamptz NOT NULL DEFAULT now(),
  dismiss_until timestamptz,
  acknowledged_at timestamptz,
  PRIMARY KEY (tenant_id, user_id, rule_id, context_key)
);

CREATE INDEX IF NOT EXISTS idx_finance_steering_notif_suppression_user
  ON public.finance_steering_notification_suppression (tenant_id, user_id, rule_id);

ALTER TABLE public.finance_steering_notification_suppression ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_notification_suppression_select_own ON public.finance_steering_notification_suppression;
CREATE POLICY finance_steering_notification_suppression_select_own
  ON public.finance_steering_notification_suppression
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND user_id = auth.uid()
    AND public.has_finance_role()
  );
