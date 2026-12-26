-- =====================================================
-- Migration: Notifications, Reminders, Reporting Views
-- =====================================================

-- ===================
-- 1) NOTIFICATIONS (HR-Core)
-- ===================
CREATE TABLE IF NOT EXISTS public.hr_core_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,                    -- target user
  category text NOT NULL DEFAULT 'INFO',    -- INFO, WARNING, ACTION, APPROVAL
  title text NOT NULL,
  body text,
  link text,                                -- optional deep-link path
  is_read boolean DEFAULT false,
  is_archived boolean DEFAULT false,
  source_type text,                         -- e.g. LEAVE_REQUEST, QUALIFICATION, ONBOARDING, PAYROLL
  source_id uuid,                           -- reference to source record
  created_at timestamptz DEFAULT now(),
  read_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_notifications_user
  ON public.hr_core_notifications(user_id, is_read, created_at DESC);

-- RLS
ALTER TABLE public.hr_core_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_own" ON public.hr_core_notifications
  FOR ALL USING (user_id = auth.uid());

-- ===================
-- 2) REMINDERS (HR-Core)
-- ===================
CREATE TABLE IF NOT EXISTS public.hr_core_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  reminder_type text NOT NULL,              -- DOCUMENT_EXPIRY, PROBATION_END, CONTRACT_END, QUALIFICATION_EXPIRY, BIRTHDAY, ANNIVERSARY
  entity_type text NOT NULL,                -- EMPLOYEE, QUALIFICATION, DOCUMENT, CONTRACT
  entity_id uuid NOT NULL,
  target_user_id uuid,                      -- who should be notified (NULL = all HR)
  due_date date NOT NULL,
  remind_days_before integer DEFAULT 30,    -- create notification X days before
  last_triggered_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminders_due
  ON public.hr_core_reminders(due_date, is_active)
  WHERE is_active = true;

-- Function to process due reminders and create notifications
CREATE OR REPLACE FUNCTION public.hr_core_process_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count integer := 0;
  v_reminder RECORD;
BEGIN
  FOR v_reminder IN
    SELECT r.*, t.name as tenant_name
    FROM public.hr_core_reminders r
    JOIN public.tenants t ON t.id = r.tenant_id
    WHERE r.is_active = true
      AND r.due_date - r.remind_days_before * INTERVAL '1 day' <= CURRENT_DATE
      AND (r.last_triggered_at IS NULL OR r.last_triggered_at < CURRENT_DATE - INTERVAL '1 day')
  LOOP
    -- Create notification for target user (or all HR users if NULL)
    IF v_reminder.target_user_id IS NOT NULL THEN
      INSERT INTO public.hr_core_notifications (tenant_id, user_id, category, title, body, source_type, source_id, link)
      VALUES (
        v_reminder.tenant_id,
        v_reminder.target_user_id,
        CASE WHEN v_reminder.due_date <= CURRENT_DATE THEN 'WARNING' ELSE 'INFO' END,
        v_reminder.reminder_type || ': Fällig am ' || v_reminder.due_date::text,
        'Automatische Erinnerung für ' || v_reminder.entity_type || ' (' || v_reminder.reminder_type || ')',
        v_reminder.reminder_type,
        v_reminder.entity_id,
        NULL
      );
    ELSE
      -- Notify all HR users in the tenant
      INSERT INTO public.hr_core_notifications (tenant_id, user_id, category, title, body, source_type, source_id)
      SELECT
        v_reminder.tenant_id,
        ur.user_id,
        CASE WHEN v_reminder.due_date <= CURRENT_DATE THEN 'WARNING' ELSE 'INFO' END,
        v_reminder.reminder_type || ': Fällig am ' || v_reminder.due_date::text,
        'Automatische Erinnerung für ' || v_reminder.entity_type,
        v_reminder.reminder_type,
        v_reminder.entity_id
      FROM public.user_roles ur
      JOIN public.roles ro ON ro.id = ur.role_id
      WHERE ur.tenant_id = v_reminder.tenant_id
        AND ro.name IN ('admin', 'hr');
    END IF;

    UPDATE public.hr_core_reminders SET last_triggered_at = now() WHERE id = v_reminder.id;
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ===================
-- 3) REPORTING VIEWS (HR+ where noted)
-- ===================

-- Headcount by Department (HR-Core view)
CREATE OR REPLACE VIEW public.hr_core_v_headcount_by_dept AS
SELECT
  e.tenant_id,
  d.id AS department_id,
  d.name AS department_name,
  COUNT(*) FILTER (WHERE e.is_active) AS active_count,
  COUNT(*) FILTER (WHERE NOT e.is_active) AS inactive_count,
  COUNT(*) AS total_count
FROM public.hr_core_employees e
LEFT JOIN public.departments d ON d.id = e.department_id
GROUP BY e.tenant_id, d.id, d.name;

-- Headcount by Location (HR-Core view)
CREATE OR REPLACE VIEW public.hr_core_v_headcount_by_location AS
SELECT
  e.tenant_id,
  l.id AS location_id,
  l.name AS location_name,
  COUNT(*) FILTER (WHERE e.is_active) AS active_count,
  COUNT(*) FILTER (WHERE NOT e.is_active) AS inactive_count,
  COUNT(*) AS total_count
FROM public.hr_core_employees e
LEFT JOIN public.locations l ON l.id = e.location_id
GROUP BY e.tenant_id, l.id, l.name;

-- Qualification Matrix (HR+ view)
CREATE OR REPLACE VIEW public.hr_plus_v_qualification_matrix AS
SELECT
  e.tenant_id,
  e.id AS employee_id,
  e.first_name,
  e.last_name,
  e.employee_number,
  e.department_id,
  d.name AS department_name,
  qc.id AS qualification_id,
  qc.name AS qualification_name,
  qc.category AS qualification_category,
  qc.is_mandatory,
  eq.status AS qualification_status,
  eq.expires_at,
  eq.acquired_at,
  eq.document_path
FROM public.hr_core_employees e
LEFT JOIN public.departments d ON d.id = e.department_id
CROSS JOIN public.hr_plus_qualification_catalog qc
LEFT JOIN public.hr_plus_employee_qualifications eq
  ON eq.employee_id = e.id AND eq.qualification_id = qc.id
WHERE e.is_active = true AND qc.is_active = true;

-- Payroll Period Summary (HR-Core view)
CREATE OR REPLACE VIEW public.hr_core_v_payroll_period_summary AS
SELECT
  pp.tenant_id,
  pp.id AS period_id,
  pp.year,
  pp.month,
  pp.status,
  COUNT(DISTINCT pi.employment_id) AS employee_count,
  COUNT(pil.id) AS line_count,
  COALESCE(SUM(pil.amount), 0) AS total_amount,
  COALESCE(SUM(pil.quantity), 0) AS total_quantity
FROM public.hr_core_pay_periods pp
LEFT JOIN public.hr_core_payroll_inputs pi ON pi.pay_period_id = pp.id
LEFT JOIN public.hr_core_payroll_input_lines pil ON pil.payroll_input_id = pi.id
GROUP BY pp.tenant_id, pp.id, pp.year, pp.month, pp.status;
