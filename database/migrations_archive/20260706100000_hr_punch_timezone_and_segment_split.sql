-- =====================================================
-- Punch clock follow-up: tenant timezone + segment split
--
-- 1) The working-day boundary (work_date) is now derived from a
--    per-tenant IANA timezone configured by the admin under
--    Settings → Language & Region (tenant_settings.timezone),
--    instead of the database server timezone.
-- 2) Closed segments can be split at a point in time so that
--    partial spans can be rebooked onto different projects.
-- =====================================================

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Europe/Berlin';

-- Resolve the effective timezone for a tenant (safe fallback).
CREATE OR REPLACE FUNCTION public.hr_tenant_timezone(p_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_tz text;
BEGIN
  SELECT timezone INTO v_tz
  FROM public.tenant_settings
  WHERE tenant_id = p_tenant_id;

  IF v_tz IS NULL OR v_tz = '' THEN
    RETURN 'Europe/Berlin';
  END IF;

  -- Guard against an invalid stored value breaking punch operations
  BEGIN
    PERFORM now() AT TIME ZONE v_tz;
  EXCEPTION WHEN OTHERS THEN
    RETURN 'Europe/Berlin';
  END;

  RETURN v_tz;
END;
$$;

-- Current working date for an employee, in the tenant timezone.
CREATE OR REPLACE FUNCTION public.hr_punch_today(p_employee_id uuid)
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT (now() AT TIME ZONE public.hr_tenant_timezone(e.tenant_id))::date
  FROM public.hr_core_employees e
  WHERE e.id = p_employee_id;
$$;

-- Clock in: work_date now derived from the tenant timezone.
CREATE OR REPLACE FUNCTION public.hr_punch_clock_in(
  p_employee_id uuid,
  p_project_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id uuid;
  v_work_date date;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hr_core_work_sessions
    WHERE employee_id = p_employee_id AND ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'PUNCH_ALREADY_CLOCKED_IN';
  END IF;

  v_work_date := public.hr_punch_today(p_employee_id);
  IF v_work_date IS NULL THEN
    RAISE EXCEPTION 'PUNCH_EMPLOYEE_NOT_FOUND';
  END IF;

  INSERT INTO public.hr_core_work_sessions (employee_id, work_date)
  VALUES (p_employee_id, v_work_date)
  RETURNING id INTO v_session_id;

  INSERT INTO public.hr_core_work_session_segments (session_id, employee_id, segment_type, project_id)
  VALUES (
    v_session_id,
    p_employee_id,
    CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
    p_project_id
  );

  RETURN v_session_id;
END;
$$;

-- Booking: day start/end times converted to the tenant timezone.
CREATE OR REPLACE FUNCTION public.hr_punch_book_day(
  p_employee_id uuid,
  p_work_date date
)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
  v_tz text;
  v_start time;
  v_end time;
  v_break_minutes int;
  v_gross_hours numeric;
  v_worked_hours numeric;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hr_core_work_sessions
    WHERE employee_id = p_employee_id AND work_date = p_work_date AND ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'PUNCH_SESSION_STILL_OPEN';
  END IF;

  SELECT tenant_id INTO v_tenant_id
  FROM public.hr_core_employees
  WHERE id = p_employee_id;
  v_tz := public.hr_tenant_timezone(v_tenant_id);

  SELECT
    MIN(started_at AT TIME ZONE v_tz)::time,
    MAX(ended_at AT TIME ZONE v_tz)::time,
    COALESCE(SUM(break_minutes), 0),
    COALESCE(SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 3600.0), 0)
  INTO v_start, v_end, v_break_minutes, v_gross_hours
  FROM public.hr_core_work_sessions
  WHERE employee_id = p_employee_id
    AND work_date = p_work_date
    AND status IN ('CLOSED', 'BOOKED');

  IF v_start IS NULL THEN
    RAISE EXCEPTION 'PUNCH_NOTHING_TO_BOOK';
  END IF;

  v_worked_hours := ROUND(GREATEST(v_gross_hours - v_break_minutes / 60.0, 0)::numeric, 2);

  INSERT INTO public.hr_core_time_entries (
    tenant_id, employee_id, entry_date, start_time, end_time,
    break_minutes, worked_hours, entry_type
  )
  VALUES (
    v_tenant_id, p_employee_id, p_work_date, v_start, v_end,
    v_break_minutes, v_worked_hours, 'WORK'
  )
  ON CONFLICT (employee_id, entry_date) DO UPDATE SET
    start_time = EXCLUDED.start_time,
    end_time = EXCLUDED.end_time,
    break_minutes = EXCLUDED.break_minutes,
    worked_hours = EXCLUDED.worked_hours,
    updated_at = now()
  WHERE hr_core_time_entries.is_approved IS NOT TRUE;

  UPDATE public.hr_core_work_sessions
  SET status = 'BOOKED'
  WHERE employee_id = p_employee_id
    AND work_date = p_work_date
    AND status = 'CLOSED';

  RETURN v_worked_hours;
END;
$$;

-- Split a closed segment at a point in time. The original segment is
-- shortened to [start, split), a new segment covers [split, end) with
-- the same type/project/note. Both parts can then be rebooked separately.
CREATE OR REPLACE FUNCTION public.hr_punch_split_segment(
  p_segment_id uuid,
  p_split_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_seg public.hr_core_work_session_segments%ROWTYPE;
  v_new_id uuid;
BEGIN
  SELECT * INTO v_seg
  FROM public.hr_core_work_session_segments
  WHERE id = p_segment_id;

  IF v_seg.id IS NULL OR v_seg.ended_at IS NULL THEN
    RAISE EXCEPTION 'PUNCH_SEGMENT_NOT_SPLITTABLE';
  END IF;

  IF p_split_at <= v_seg.started_at OR p_split_at >= v_seg.ended_at THEN
    RAISE EXCEPTION 'PUNCH_SPLIT_OUT_OF_RANGE';
  END IF;

  UPDATE public.hr_core_work_session_segments
  SET ended_at = p_split_at
  WHERE id = p_segment_id;

  INSERT INTO public.hr_core_work_session_segments (
    tenant_id, session_id, employee_id, segment_type, project_id,
    started_at, ended_at, note
  )
  VALUES (
    v_seg.tenant_id, v_seg.session_id, v_seg.employee_id, v_seg.segment_type,
    v_seg.project_id, p_split_at, v_seg.ended_at, v_seg.note
  )
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.hr_tenant_timezone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_today(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_split_segment(uuid, timestamptz) TO authenticated;
