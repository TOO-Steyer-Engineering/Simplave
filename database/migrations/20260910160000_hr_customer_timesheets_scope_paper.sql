-- Stundenzettel: scope (customer|month), paper signing, Personalakte Self-INSERT

ALTER TABLE public.hr_customer_timesheets
  ADD COLUMN IF NOT EXISTS signing_method text NOT NULL DEFAULT 'digital',
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS scope_key text;

UPDATE public.hr_customer_timesheets
SET scope_key = customer_id::text
WHERE scope_key IS NULL;

ALTER TABLE public.hr_customer_timesheets
  ALTER COLUMN scope_key SET NOT NULL;

ALTER TABLE public.hr_customer_timesheets
  DROP CONSTRAINT IF EXISTS hr_customer_timesheets_unique_version;

ALTER TABLE public.hr_customer_timesheets
  ALTER COLUMN customer_id DROP NOT NULL;

ALTER TABLE public.hr_customer_timesheets
  ALTER COLUMN customer_signature_path DROP NOT NULL,
  ALTER COLUMN employee_signature_path DROP NOT NULL,
  ALTER COLUMN customer_signed_at DROP NOT NULL;

ALTER TABLE public.hr_customer_timesheets
  DROP CONSTRAINT IF EXISTS hr_customer_timesheets_signing_method_check;

ALTER TABLE public.hr_customer_timesheets
  DROP CONSTRAINT IF EXISTS hr_customer_timesheets_scope_check;

ALTER TABLE public.hr_customer_timesheets
  DROP CONSTRAINT IF EXISTS hr_customer_timesheets_scope_customer_check;

ALTER TABLE public.hr_customer_timesheets
  DROP CONSTRAINT IF EXISTS hr_customer_timesheets_paper_sigs_check;

ALTER TABLE public.hr_customer_timesheets
  ADD CONSTRAINT hr_customer_timesheets_signing_method_check
    CHECK (signing_method IN ('digital', 'paper')),
  ADD CONSTRAINT hr_customer_timesheets_scope_check
    CHECK (scope IN ('customer', 'month')),
  ADD CONSTRAINT hr_customer_timesheets_scope_customer_check
    CHECK (
      (scope = 'customer' AND customer_id IS NOT NULL AND scope_key = customer_id::text)
      OR (scope = 'month' AND customer_id IS NULL AND scope_key = '__month__')
    ),
  ADD CONSTRAINT hr_customer_timesheets_unique_version UNIQUE (
    tenant_id, employee_id, scope_key, period_year, period_month, version
  ),
  ADD CONSTRAINT hr_customer_timesheets_paper_sigs_check
    CHECK (
      signing_method = 'paper'
      OR (
        customer_signature_path IS NOT NULL
        AND employee_signature_path IS NOT NULL
        AND customer_signed_at IS NOT NULL
      )
    );

COMMENT ON COLUMN public.hr_customer_timesheets.signing_method IS
  'digital = canvas signatures; paper = uploaded signed scan';
COMMENT ON COLUMN public.hr_customer_timesheets.scope IS
  'customer = one customer; month = all billable customers in period';
COMMENT ON COLUMN public.hr_customer_timesheets.scope_key IS
  'customer of customer_id or __month__; used for version uniqueness and storage paths';

-- Self-Service may insert own TIMESHEET documents (mirror after sign/upload)
DROP POLICY IF EXISTS hr_core_employee_documents_self_timesheet_insert ON public.hr_core_employee_documents;
CREATE POLICY hr_core_employee_documents_self_timesheet_insert
  ON public.hr_core_employee_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND employee_id = public.current_employee_id()
    AND category = 'TIMESHEET'
    AND is_private = false
  );
