-- Manual closed session for today (forgotten punch) — employee self-service + dashboard widget.

CREATE OR REPLACE FUNCTION public.hr_punch_manual_entry(
  p_employee_id uuid,
  p_start_time time,
  p_end_time time,
  p_segment_type text DEFAULT 'INTERNAL',
  p_project_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
  v_tz text;
  v_work_date date;
  v_started_at timestamptz;
  v_ended_at timestamptz;
  v_session_id uuid;
BEGIN
  IF p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_INVALID_RANGE';
  END IF;

  IF p_segment_type NOT IN ('INTERNAL', 'PROJECT') THEN
    RAISE EXCEPTION 'PUNCH_INVALID_SEGMENT_TYPE';
  END IF;

  IF p_segment_type = 'PROJECT' AND p_project_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_PROJECT_REQUIRED';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.hr_core_work_sessions
    WHERE employee_id = p_employee_id AND ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'PUNCH_ALREADY_CLOCKED_IN';
  END IF;

  SELECT tenant_id INTO v_tenant_id
  FROM public.hr_core_employees
  WHERE id = p_employee_id;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_EMPLOYEE_NOT_FOUND';
  END IF;

  v_work_date := public.hr_punch_today(p_employee_id);
  v_tz := public.hr_tenant_timezone(v_tenant_id);
  v_started_at := (v_work_date + p_start_time) AT TIME ZONE v_tz;
  v_ended_at := (v_work_date + p_end_time) AT TIME ZONE v_tz;

  IF v_ended_at <= v_started_at THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_INVALID_RANGE';
  END IF;

  INSERT INTO public.hr_core_work_sessions (
    employee_id, work_date, started_at, ended_at, status, break_minutes
  )
  VALUES (p_employee_id, v_work_date, v_started_at, v_ended_at, 'CLOSED', 0)
  RETURNING id INTO v_session_id;

  INSERT INTO public.hr_core_work_session_segments (
    session_id, employee_id, segment_type, project_id, started_at, ended_at
  )
  VALUES (
    v_session_id,
    p_employee_id,
    p_segment_type,
    p_project_id,
    v_started_at,
    v_ended_at
  );

  RETURN v_session_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.hr_punch_manual_entry(uuid, time, time, text, uuid) TO authenticated;
