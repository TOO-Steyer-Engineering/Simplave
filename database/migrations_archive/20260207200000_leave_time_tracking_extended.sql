-- =====================================================
-- PART 1: Extend Leave Types with categories
-- =====================================================

-- Add category to leave_types if not exists
ALTER TABLE public.leave_types ADD COLUMN IF NOT EXISTS category text DEFAULT 'PAID' 
  CHECK (category IN ('PAID', 'SPECIAL', 'UNPAID', 'FLEXTIME'));

-- Add requires_reason field for special leave
ALTER TABLE public.leave_types ADD COLUMN IF NOT EXISTS requires_reason boolean DEFAULT false;

-- =====================================================
-- PART 2: Time Tracking / Zeiterfassung
-- =====================================================

-- Time entries table for actual worked hours
CREATE TABLE IF NOT EXISTS public.time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  start_time time,
  end_time time,
  break_minutes int DEFAULT 0,
  worked_hours numeric(5,2) NOT NULL, -- Can be calculated or manually entered
  entry_type text DEFAULT 'WORK' CHECK (entry_type IN ('WORK', 'SICK', 'LEAVE', 'HOLIDAY', 'FLEXTIME')),
  project_id uuid, -- Optional project reference
  note text,
  is_approved boolean DEFAULT false,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_time_entries_employee ON public.time_entries(employee_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_date ON public.time_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_time_entries_tenant ON public.time_entries(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_time_entries_employee_date ON public.time_entries(employee_id, entry_date);

-- Monthly target hours per employee (Soll-Stunden)
CREATE TABLE IF NOT EXISTS public.employee_work_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  valid_from date NOT NULL,
  valid_to date,
  weekly_target_hours numeric(5,2) NOT NULL DEFAULT 40, -- Soll-Wochenstunden
  work_days_per_week int DEFAULT 5,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_work_schedules_employee ON public.employee_work_schedules(employee_id);

-- Overtime balance view (calculated monthly)
CREATE TABLE IF NOT EXISTS public.overtime_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  year_month text NOT NULL, -- Format: YYYY-MM
  target_hours numeric(7,2) NOT NULL DEFAULT 0, -- Soll
  actual_hours numeric(7,2) NOT NULL DEFAULT 0, -- Ist
  overtime_hours numeric(7,2) GENERATED ALWAYS AS (actual_hours - target_hours) STORED, -- Überstunden
  flextime_used numeric(7,2) DEFAULT 0, -- Durch Gleitzeit abgebaut
  carry_over numeric(7,2) DEFAULT 0, -- Übertrag vom Vormonat
  balance numeric(7,2) GENERATED ALWAYS AS (actual_hours - target_hours - flextime_used + carry_over) STORED,
  calculated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, year_month)
);

CREATE INDEX IF NOT EXISTS idx_overtime_balances_employee ON public.overtime_balances(employee_id);

-- =====================================================
-- PART 3: Flextime Requests (Gleitzeitanträge)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.flextime_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  request_date date NOT NULL, -- Datum für Gleitzeit
  hours_requested numeric(5,2) NOT NULL, -- Stunden
  reason text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  rejection_reason text,
  submitted_at timestamptz DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flextime_requests_employee ON public.flextime_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_flextime_requests_status ON public.flextime_requests(status);

-- =====================================================
-- PART 4: Extend Leave Requests
-- =====================================================

-- Add special_reason field for Sonderurlaub
ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS special_reason text;

-- =====================================================
-- PART 5: RLS Policies
-- =====================================================

-- Time entries RLS
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;

-- Workers can view and manage their own entries
CREATE POLICY time_entries_own_select ON public.time_entries 
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY time_entries_own_insert ON public.time_entries 
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY time_entries_own_update ON public.time_entries 
  FOR UPDATE USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

-- Work schedules RLS
ALTER TABLE public.employee_work_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY work_schedules_tenant_read ON public.employee_work_schedules 
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY work_schedules_tenant_write ON public.employee_work_schedules 
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Overtime balances RLS
ALTER TABLE public.overtime_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY overtime_balances_own_or_tenant ON public.overtime_balances 
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY overtime_balances_tenant_write ON public.overtime_balances 
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Flextime requests RLS
ALTER TABLE public.flextime_requests ENABLE ROW LEVEL SECURITY;

-- Workers can view own and create own
CREATE POLICY flextime_requests_own_select ON public.flextime_requests 
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY flextime_requests_own_insert ON public.flextime_requests 
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY flextime_requests_tenant_manage ON public.flextime_requests 
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Update leave_requests RLS for worker self-service
DROP POLICY IF EXISTS leave_requests_tenant_read ON public.leave_requests;
DROP POLICY IF EXISTS leave_requests_tenant_write ON public.leave_requests;

-- Workers can view and create their own leave requests
CREATE POLICY leave_requests_own_select ON public.leave_requests 
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY leave_requests_own_insert ON public.leave_requests 
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
  );

-- HR/Admin can manage all
CREATE POLICY leave_requests_tenant_manage ON public.leave_requests 
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- =====================================================
-- PART 6: Grants
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_work_schedules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.overtime_balances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flextime_requests TO authenticated;

-- =====================================================
-- PART 7: Helper function to calculate overtime for an employee
-- =====================================================

CREATE OR REPLACE FUNCTION public.calculate_employee_overtime(
  p_employee_id uuid,
  p_year_month text -- Format: YYYY-MM
)
RETURNS TABLE(target_hours numeric, actual_hours numeric, overtime numeric, balance numeric) AS $$
DECLARE
  v_weekly_target numeric;
  v_work_days int;
  v_month_start date;
  v_month_end date;
  v_working_days int;
  v_target numeric;
  v_actual numeric;
  v_flextime_used numeric;
  v_carry_over numeric;
BEGIN
  v_month_start := (p_year_month || '-01')::date;
  v_month_end := (v_month_start + interval '1 month' - interval '1 day')::date;
  
  -- Get work schedule
  SELECT weekly_target_hours, work_days_per_week INTO v_weekly_target, v_work_days
  FROM public.employee_work_schedules
  WHERE employee_id = p_employee_id
    AND valid_from <= v_month_end
    AND (valid_to IS NULL OR valid_to >= v_month_start)
  ORDER BY valid_from DESC
  LIMIT 1;
  
  -- Default if no schedule
  v_weekly_target := COALESCE(v_weekly_target, 40);
  v_work_days := COALESCE(v_work_days, 5);
  
  -- Calculate working days in month (simplified: weekdays only)
  SELECT COUNT(*) INTO v_working_days
  FROM generate_series(v_month_start, v_month_end, '1 day'::interval) d
  WHERE EXTRACT(DOW FROM d) BETWEEN 1 AND 5;
  
  -- Target hours
  v_target := (v_weekly_target / v_work_days) * v_working_days;
  
  -- Actual hours from time entries
  SELECT COALESCE(SUM(worked_hours), 0) INTO v_actual
  FROM public.time_entries
  WHERE employee_id = p_employee_id
    AND entry_date BETWEEN v_month_start AND v_month_end
    AND entry_type = 'WORK';
  
  -- Flextime used this month
  SELECT COALESCE(SUM(hours_requested), 0) INTO v_flextime_used
  FROM public.flextime_requests
  WHERE employee_id = p_employee_id
    AND request_date BETWEEN v_month_start AND v_month_end
    AND status = 'APPROVED';
  
  -- Carry over from previous month
  SELECT COALESCE(ob.balance, 0) INTO v_carry_over
  FROM public.overtime_balances ob
  WHERE ob.employee_id = p_employee_id
    AND ob.year_month = to_char(v_month_start - interval '1 month', 'YYYY-MM');
  
  RETURN QUERY SELECT 
    v_target::numeric,
    v_actual::numeric,
    (v_actual - v_target)::numeric,
    (v_actual - v_target - v_flextime_used + v_carry_over)::numeric;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
