-- VPSR-02: SEPA Production Readiness – approval gate, bank submission, execution date.

-- vendor_payment_runs: execution_date, approval_status, bank_submission_status
ALTER TABLE public.vendor_payment_runs
  ADD COLUMN IF NOT EXISTS execution_date date NULL,
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'not_required'
    CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS bank_submission_status text NOT NULL DEFAULT 'not_submitted'
    CHECK (bank_submission_status IN ('not_submitted', 'submitted_manually'));

-- vendor_payment_run_exports: approval_status, is_released, artifact_version
ALTER TABLE public.vendor_payment_run_exports
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'not_required'
    CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS is_released boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS artifact_version text NOT NULL DEFAULT '1';

-- Bank submission tracking (run-level) – submission_reference, submitted_note
ALTER TABLE public.vendor_payment_runs
  ADD COLUMN IF NOT EXISTS submission_reference text NULL,
  ADD COLUMN IF NOT EXISTS submitted_note text NULL;

-- Backfill: existing rows get default values
UPDATE public.vendor_payment_runs
SET approval_status = COALESCE(approval_status, 'not_required'),
    bank_submission_status = COALESCE(bank_submission_status, 'not_submitted')
WHERE approval_status IS NULL OR bank_submission_status IS NULL;

UPDATE public.vendor_payment_run_exports
SET approval_status = COALESCE(approval_status, 'not_required'),
    is_released = COALESCE(is_released, false),
    artifact_version = COALESCE(artifact_version, '1')
WHERE approval_status IS NULL OR is_released IS NULL OR artifact_version IS NULL;

COMMENT ON COLUMN public.vendor_payment_runs.execution_date IS 'VPSR: Requested execution date for SEPA pain.001 ReqdExctnDt';
COMMENT ON COLUMN public.vendor_payment_runs.approval_status IS 'VPSR-03: Run-level approval gate – invalidated on run changes';
COMMENT ON COLUMN public.vendor_payment_runs.bank_submission_status IS 'VPSR-04: submitted_manually only – no real Bank API';
COMMENT ON COLUMN public.vendor_payment_run_exports.approval_status IS 'VPSR-03: Export-level approval – required for final pain.001 download';
COMMENT ON COLUMN public.vendor_payment_run_exports.is_released IS 'VPSR: Final released artifact – immutable';

-- Allow UPDATE for approval workflow
GRANT UPDATE ON public.vendor_payment_run_exports TO authenticated;
