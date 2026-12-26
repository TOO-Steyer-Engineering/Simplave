-- Ansprechpartner für den Versand des Stundenzettels: je Mitarbeiter und Kunde einmal hinterlegt
-- („Gesamter Monat“ = customer_key 'month'). Nur der Mitarbeiter selbst liest und schreibt.

BEGIN;

CREATE TABLE IF NOT EXISTS public.hr_timesheet_recipients (
  tenant_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,
  customer_key text NOT NULL,
  name text NOT NULL DEFAULT '',
  email text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (employee_id, customer_key),
  CONSTRAINT hr_timesheet_recipients_email_len CHECK (char_length(email) BETWEEN 3 AND 320),
  CONSTRAINT hr_timesheet_recipients_name_len CHECK (char_length(name) <= 120),
  CONSTRAINT hr_timesheet_recipients_key_len CHECK (char_length(customer_key) BETWEEN 1 AND 64)
);

ALTER TABLE public.hr_timesheet_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hr_timesheet_recipients_own ON public.hr_timesheet_recipients;
CREATE POLICY hr_timesheet_recipients_own ON public.hr_timesheet_recipients
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_timesheet_recipients TO authenticated;

COMMIT;
