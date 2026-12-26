-- D13: Company Snapshot Persistence for Invoices
-- Typisierte JSONB-Spalte für persistierte Company-Stammdaten

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS company_snapshot jsonb NULL;

COMMENT ON COLUMN public.finance_invoices.company_snapshot IS
  'Persisted company context snapshot at time of invoice issuance (D13). Typed as CompanySnapshot.';
