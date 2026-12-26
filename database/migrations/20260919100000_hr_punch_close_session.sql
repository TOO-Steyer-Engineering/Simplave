-- Close an open punch session with an explicit end time (forgotten clock-out).
-- Own employee only; does not rewrite segment history like hr_punch_manual_update.

BEGIN;

DROP FUNCTION IF EXISTS public.hr_punch_close_session(uuid, timestamp with time zone);

CREATE FUNCTION public.hr_punch_close_session(
  p_session_id uuid,
  p_ended_at timestamp with time zone
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_employee_id uuid;
  v_work_date date;
  v_started_at timestamptz;
  v_break_minutes integer;
BEGIN
  SELECT s.employee_id, s.work_date, s.started_at
    INTO v_employee_id, v_work_date, v_started_at
  FROM public.hr_core_work_sessions s
  WHERE s.id = p_session_id
    AND s.ended_at IS NULL;

  IF v_employee_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_CLOSE_NOT_OPEN';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.hr_core_employees e
    WHERE e.id = v_employee_id
      AND e.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'PUNCH_FORBIDDEN';
  END IF;

  IF p_ended_at IS NULL OR p_ended_at <= v_started_at OR p_ended_at > now() THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_INVALID_RANGE';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.hr_core_work_session_segments seg
    WHERE seg.employee_id = v_employee_id
      AND seg.session_id <> p_session_id
      AND tstzrange(seg.started_at, COALESCE(seg.ended_at, now()), '[)')
          && tstzrange(v_started_at, p_ended_at, '[)')
  ) THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_OVERLAP';
  END IF;

  UPDATE public.hr_core_work_session_segments
  SET ended_at = p_ended_at
  WHERE session_id = p_session_id
    AND ended_at IS NULL;

  SELECT COALESCE(
    ROUND(SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60.0))::int, 0)
  INTO v_break_minutes
  FROM public.hr_core_work_session_segments
  WHERE session_id = p_session_id
    AND segment_type = 'BREAK';

  UPDATE public.hr_core_work_sessions
  SET
    ended_at = p_ended_at,
    status = 'CLOSED',
    break_minutes = v_break_minutes
  WHERE id = p_session_id;

  BEGIN
    PERFORM public.hr_punch_book_day(v_employee_id, v_work_date);
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM NOT IN ('PUNCH_SESSION_STILL_OPEN', 'PUNCH_NOTHING_TO_BOOK') THEN
        RAISE;
      END IF;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.hr_punch_close_session(uuid, timestamp with time zone) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hr_punch_close_session(uuid, timestamp with time zone) TO authenticated;

COMMIT;
