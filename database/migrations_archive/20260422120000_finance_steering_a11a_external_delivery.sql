-- A11a — External delivery preferences, outbox (email), digest ledger; tenant governance flag.
-- In-app delivery (A10) unchanged; external paths are opt-in and channel-governed in application code.

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS finance_steering_external_email_allowed boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.tenant_settings.finance_steering_external_email_allowed IS
  'Tenant governance: when false, no Finance steering notification emails are enqueued (A11a).';

CREATE TABLE IF NOT EXISTS public.finance_steering_external_delivery_preferences (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email_enabled boolean NOT NULL DEFAULT false,
  email_frequency text NOT NULL DEFAULT 'off'
    CHECK (email_frequency IN ('off', 'immediate', 'digest_daily', 'digest_weekly')),
  push_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_fin_steering_ext_prefs_tenant
  ON public.finance_steering_external_delivery_preferences (tenant_id);

ALTER TABLE public.finance_steering_external_delivery_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_steering_ext_prefs_select_own ON public.finance_steering_external_delivery_preferences;
CREATE POLICY finance_steering_ext_prefs_select_own
  ON public.finance_steering_external_delivery_preferences
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND user_id = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_ext_prefs_insert_own ON public.finance_steering_external_delivery_preferences;
CREATE POLICY finance_steering_ext_prefs_insert_own
  ON public.finance_steering_external_delivery_preferences
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND user_id = auth.uid()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_steering_ext_prefs_update_own ON public.finance_steering_external_delivery_preferences;
CREATE POLICY finance_steering_ext_prefs_update_own
  ON public.finance_steering_external_delivery_preferences
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND user_id = auth.uid()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND user_id = auth.uid()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE ON public.finance_steering_external_delivery_preferences TO authenticated;

CREATE TABLE IF NOT EXISTS public.finance_steering_external_delivery_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel = 'email'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'stubbed')),
  idempotency_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  CONSTRAINT uq_fin_steering_ext_outbox_idem UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_fin_steering_ext_outbox_pending
  ON public.finance_steering_external_delivery_outbox (status, created_at)
  WHERE status = 'pending';

ALTER TABLE public.finance_steering_external_delivery_outbox ENABLE ROW LEVEL SECURITY;

-- No authenticated policies: application uses service role for queue operations.

CREATE TABLE IF NOT EXISTS public.finance_steering_external_digest_ledger (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_key text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, period_key)
);

ALTER TABLE public.finance_steering_external_digest_ledger ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.finance_steering_external_digest_ledger IS
  'A11a digest accumulation (daily/weekly keys). Sending is batch/stub until a scheduler is wired.';
