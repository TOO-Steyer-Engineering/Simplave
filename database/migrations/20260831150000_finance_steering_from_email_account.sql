BEGIN;

ALTER TABLE public.finance_steering_external_delivery_preferences
  ADD COLUMN IF NOT EXISTS from_email_account_id uuid;

COMMENT ON COLUMN public.finance_steering_external_delivery_preferences.from_email_account_id IS
  'Connected mailbox used as From for Finance steering emails. NULL falls back to ERP_FINANCE_STEERING_MAIL_FROM.';

ALTER TABLE public.finance_steering_external_delivery_preferences
  DROP CONSTRAINT IF EXISTS finance_steering_ext_prefs_from_account_fk;

ALTER TABLE public.finance_steering_external_delivery_preferences
  ADD CONSTRAINT finance_steering_ext_prefs_from_account_fk
  FOREIGN KEY (from_email_account_id)
  REFERENCES mail.email_accounts(id)
  ON DELETE SET NULL;

COMMIT;
