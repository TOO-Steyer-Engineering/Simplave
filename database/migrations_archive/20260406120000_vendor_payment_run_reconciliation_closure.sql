-- VPCR-03: Manual Closure Metadata für Vendor Payment Runs.
-- Speichert closed_at, closed_by, resolution_note nachvollziehbar.

ALTER TABLE public.vendor_payment_runs
  ADD COLUMN IF NOT EXISTS manual_closed_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS manual_closed_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS manual_close_resolution_note text NULL;

COMMENT ON COLUMN public.vendor_payment_runs.manual_closed_at IS 'VPCR-03: Zeitpunkt des manuellen Abschlusses';
COMMENT ON COLUMN public.vendor_payment_runs.manual_closed_by IS 'VPCR-03: Benutzer, der manuell abgeschlossen hat';
COMMENT ON COLUMN public.vendor_payment_runs.manual_close_resolution_note IS 'VPCR-03: Pflichtfeld: Begründung für manuellen Abschluss';
