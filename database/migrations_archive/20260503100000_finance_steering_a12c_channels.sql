-- A12c — Push channel in outbox, tenant push governance, push frequency preference, optional skipped terminal state.

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS finance_steering_external_push_allowed boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.tenant_settings.finance_steering_external_push_allowed IS
  'A12c: when false, no Finance steering push outbox rows are enqueued (tenant kill-switch).';

ALTER TABLE public.finance_steering_external_delivery_preferences
  ADD COLUMN IF NOT EXISTS push_frequency text NOT NULL DEFAULT 'off'
    CHECK (push_frequency IN ('off', 'immediate'));

COMMENT ON COLUMN public.finance_steering_external_delivery_preferences.push_frequency IS
  'A12c: push mirror frequency; immediate only (no digest). Effective with push_enabled.';

ALTER TABLE public.finance_steering_external_delivery_outbox
  DROP CONSTRAINT IF EXISTS finance_steering_external_delivery_outbox_channel_check;

ALTER TABLE public.finance_steering_external_delivery_outbox
  ADD CONSTRAINT finance_steering_external_delivery_outbox_channel_check
  CHECK (channel IN ('email', 'push'));

ALTER TABLE public.finance_steering_external_delivery_outbox
  DROP CONSTRAINT IF EXISTS finance_steering_external_delivery_outbox_status_check;

ALTER TABLE public.finance_steering_external_delivery_outbox
  ADD CONSTRAINT finance_steering_external_delivery_outbox_status_check
  CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'stubbed', 'skipped'));
