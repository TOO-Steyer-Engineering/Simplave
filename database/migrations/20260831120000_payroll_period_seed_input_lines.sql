BEGIN;

-- Period initialize already fills monthly aggregates from time/leave.
-- The Perioden UI reads hr_core_payroll_input_lines — copy aggregates there
-- without duplicating codes that were already entered (manual or previous init).

CREATE OR REPLACE FUNCTION public.aggregate_period_data(p_pay_period_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_year int;
  v_month int;
  v_month_start date;
  v_month_end date;
BEGIN
  SELECT tenant_id, year, month INTO v_tenant_id, v_year, v_month
  FROM public.hr_core_pay_periods WHERE id = p_pay_period_id;

  IF v_tenant_id IS NULL THEN RETURN; END IF;

  v_month_start := make_date(v_year, v_month, 1);
  v_month_end := (v_month_start + interval '1 month' - interval '1 day')::date;

  INSERT INTO public.hr_core_time_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    te.employee_id,
    v_year,
    v_month,
    COALESCE(te.entry_type, 'WORK'),
    SUM(te.worked_hours),
    'hours'
  FROM public.hr_core_time_entries te
  WHERE te.tenant_id = v_tenant_id
    AND te.entry_date BETWEEN v_month_start AND v_month_end
  GROUP BY te.employee_id, te.entry_type
  ON CONFLICT (employee_id, year, month, code) DO UPDATE
    SET quantity = EXCLUDED.quantity;

  INSERT INTO public.hr_core_absence_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    lr.employee_id,
    v_year,
    v_month,
    COALESCE(lt.code, 'OTHER_ABSENCE'),
    SUM(lr.days_count),
    'days'
  FROM public.hr_core_leave_requests lr
  JOIN public.hr_core_leave_types lt ON lt.id = lr.leave_type_id
  WHERE lr.tenant_id = v_tenant_id
    AND lr.status = 'APPROVED'
    AND lr.start_date <= v_month_end
    AND lr.end_date >= v_month_start
  GROUP BY lr.employee_id, lt.code
  ON CONFLICT (employee_id, year, month, code) DO UPDATE
    SET quantity = EXCLUDED.quantity;

  INSERT INTO public.hr_core_payroll_input_lines (payroll_input_id, line_type, code, quantity, unit)
  SELECT
    pi.id,
    COALESCE(c.line_type, 'time'),
    ta.code,
    ta.quantity,
    ta.unit
  FROM public.hr_core_payroll_inputs pi
  JOIN public.hr_core_time_aggregates_monthly ta
    ON ta.employee_id = pi.employee_id
   AND ta.tenant_id = pi.tenant_id
   AND ta.year = v_year
   AND ta.month = v_month
  LEFT JOIN LATERAL (
    SELECT ic.line_type
    FROM public.hr_core_payroll_input_codes ic
    WHERE ic.code = ta.code
      AND ic.is_active
      AND (ic.tenant_id IS NULL OR ic.tenant_id = v_tenant_id)
    ORDER BY ic.tenant_id NULLS LAST
    LIMIT 1
  ) c ON true
  WHERE pi.pay_period_id = p_pay_period_id
    AND ta.quantity <> 0
    AND NOT EXISTS (
      SELECT 1
      FROM public.hr_core_payroll_input_lines pil
      WHERE pil.payroll_input_id = pi.id
        AND pil.code = ta.code
        AND pil.line_type = COALESCE(c.line_type, 'time')
    );

  INSERT INTO public.hr_core_payroll_input_lines (payroll_input_id, line_type, code, quantity, unit)
  SELECT
    pi.id,
    COALESCE(c.line_type, 'absence'),
    aa.code,
    aa.quantity,
    aa.unit
  FROM public.hr_core_payroll_inputs pi
  JOIN public.hr_core_absence_aggregates_monthly aa
    ON aa.employee_id = pi.employee_id
   AND aa.tenant_id = pi.tenant_id
   AND aa.year = v_year
   AND aa.month = v_month
  LEFT JOIN LATERAL (
    SELECT ic.line_type
    FROM public.hr_core_payroll_input_codes ic
    WHERE ic.code = aa.code
      AND ic.is_active
      AND (ic.tenant_id IS NULL OR ic.tenant_id = v_tenant_id)
    ORDER BY ic.tenant_id NULLS LAST
    LIMIT 1
  ) c ON true
  WHERE pi.pay_period_id = p_pay_period_id
    AND aa.quantity <> 0
    AND NOT EXISTS (
      SELECT 1
      FROM public.hr_core_payroll_input_lines pil
      WHERE pil.payroll_input_id = pi.id
        AND pil.code = aa.code
        AND pil.line_type = COALESCE(c.line_type, 'absence')
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.aggregate_period_data(uuid) TO authenticated;

COMMIT;
