ALTER TABLE public.installation_settings
  ADD COLUMN IF NOT EXISTS last_hub_pulse_at timestamptz;
