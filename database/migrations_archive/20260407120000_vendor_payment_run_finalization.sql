-- VPFO-02: Persistente Finalization-Felder für Vendor Payment Runs.
-- finalized_at, finalized_by, finalization_note – keine separate Tabelle.

ALTER TABLE public.vendor_payment_runs
  ADD COLUMN IF NOT EXISTS finalized_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS finalized_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS finalization_note text NULL;

COMMENT ON COLUMN public.vendor_payment_runs.finalized_at IS 'VPFO-02: Zeitpunkt der operativen Finalisierung';
COMMENT ON COLUMN public.vendor_payment_runs.finalized_by IS 'VPFO-02: Benutzer, der finalisiert hat';
COMMENT ON COLUMN public.vendor_payment_runs.finalization_note IS 'VPFO-02: Optionale Notiz bei Finalize; bei Reopen verpflichtend';
