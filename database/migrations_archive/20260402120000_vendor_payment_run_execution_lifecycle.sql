-- VPEL-01: Execution lifecycle for vendor payment runs.
-- Additive, idempotent. Keeps execution_status separate from business status.

-- Extend vendor_payment_runs
ALTER TABLE public.vendor_payment_runs
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS submitted_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS execution_status text NOT NULL DEFAULT 'not_submitted'
    CHECK (execution_status IN ('not_submitted', 'submitted', 'partially_executed', 'executed', 'failed', 'reversed')),
  ADD COLUMN IF NOT EXISTS execution_reference text NULL,
  ADD COLUMN IF NOT EXISTS execution_note text NULL,
  ADD COLUMN IF NOT EXISTS locked_at timestamptz NULL;

-- Backfill default for existing rows (idempotent)
UPDATE public.vendor_payment_runs
SET execution_status = COALESCE(execution_status, 'not_submitted')
WHERE execution_status IS NULL;

-- Index for run execution queries
CREATE INDEX IF NOT EXISTS idx_vendor_payment_runs_execution_status
  ON public.vendor_payment_runs(tenant_id, execution_status);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_runs_submitted_at
  ON public.vendor_payment_runs(tenant_id, submitted_at)
  WHERE submitted_at IS NOT NULL;

-- Extend vendor_payment_run_items with execution tracking
ALTER TABLE public.vendor_payment_run_items
  ADD COLUMN IF NOT EXISTS execution_status text NOT NULL DEFAULT 'pending'
    CHECK (execution_status IN ('pending', 'submitted', 'executed', 'failed', 'reversed')),
  ADD COLUMN IF NOT EXISTS executed_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS execution_reference text NULL,
  ADD COLUMN IF NOT EXISTS failure_reason text NULL,
  ADD COLUMN IF NOT EXISTS reversed_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS reversal_reason text NULL;

-- Backfill default for existing rows
UPDATE public.vendor_payment_run_items
SET execution_status = COALESCE(execution_status, 'pending')
WHERE execution_status IS NULL;

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_items_run_execution
  ON public.vendor_payment_run_items(run_id, execution_status);
