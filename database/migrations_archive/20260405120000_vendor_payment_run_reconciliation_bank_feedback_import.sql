-- VPBI: Add bank_feedback_import source_type for internal JSON import.
-- No Bank API, no CAMT/MT940 – strictly internal import path.

ALTER TABLE public.vendor_payment_run_reconciliation_events
  DROP CONSTRAINT IF EXISTS vendor_payment_run_reconciliation_events_source_type_check;

ALTER TABLE public.vendor_payment_run_reconciliation_events
  ADD CONSTRAINT vendor_payment_run_reconciliation_events_source_type_check
  CHECK (source_type IN ('manual', 'bank_file_import', 'internal_correction', 'bank_feedback_import'));
