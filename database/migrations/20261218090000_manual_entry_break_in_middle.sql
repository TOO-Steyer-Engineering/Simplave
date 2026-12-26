-- Manueller Zeiteintrag: Pause liegt in der Arbeitszeit statt am Ende angehängt.
-- Neuer optionaler Parameter p_break_started_at (die App schlägt 12:00 vor, wenn es passt);
-- ohne Angabe: Mitte der Arbeitszeit, auf 5 Minuten abgerundet. Die Arbeit wird dafür in
-- einen Abschnitt vor und einen nach der Pause geteilt.

DROP FUNCTION IF EXISTS public.hr_punch_manual_entry(uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid);
DROP FUNCTION IF EXISTS public.hr_punch_manual_update(uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid);

CREATE OR REPLACE FUNCTION public.hr_punch_manual_entry(
  p_employee_id uuid,
  p_work_date date,
  p_started_at timestamp with time zone,
  p_ended_at timestamp with time zone,
  p_break_minutes integer,
  p_project_id uuid,
  p_note text,
  p_project_work_line_id uuid DEFAULT NULL,
  p_break_started_at timestamp with time zone DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_tenant_id uuid;
  v_user_id uuid;
  v_session_id uuid;
  v_break_minutes integer;
  v_break_start timestamptz;
  v_break_end timestamptz;
  v_work_line_id uuid;
BEGIN
  SELECT tenant_id, user_id INTO v_tenant_id, v_user_id
  FROM public.hr_core_employees
  WHERE id = p_employee_id;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_EMPLOYEE_NOT_FOUND';
  END IF;

  IF v_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'PUNCH_FORBIDDEN';
  END IF;

  v_break_minutes := COALESCE(p_break_minutes, 0);
  v_work_line_id := CASE WHEN p_project_id IS NULL THEN NULL ELSE p_project_work_line_id END;
  PERFORM public.project_work_line_assert_bookable(p_project_id, v_work_line_id);

  IF p_started_at IS NULL OR p_ended_at IS NULL OR p_ended_at <= p_started_at THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_INVALID_RANGE';
  END IF;

  IF v_break_minutes < 0
     OR (v_break_minutes::numeric * 60000) >= (EXTRACT(EPOCH FROM (p_ended_at - p_started_at)) * 1000) THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_BREAK_TOO_LONG';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.hr_core_work_session_segments seg
    WHERE seg.employee_id = p_employee_id
      AND tstzrange(seg.started_at, COALESCE(seg.ended_at, now()), '[)')
          && tstzrange(p_started_at, p_ended_at, '[)')
  ) THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_OVERLAP';
  END IF;

  INSERT INTO public.hr_core_work_sessions (
    tenant_id, employee_id, work_date, started_at, ended_at,
    break_minutes, status, note, origin
  )
  VALUES (
    v_tenant_id, p_employee_id, p_work_date, p_started_at, p_ended_at,
    v_break_minutes, 'CLOSED', p_note, 'manual'
  )
  RETURNING id INTO v_session_id;

  -- Pause in die Mitte der Arbeitszeit legen (oder ab der übergebenen Uhrzeit), nicht ans Ende.
  IF v_break_minutes > 0 THEN
    v_break_start := COALESCE(
      p_break_started_at,
      date_trunc('minute', p_started_at
        + ((p_ended_at - p_started_at) - make_interval(mins => v_break_minutes)) / 2)
    );
    -- auf 5 Minuten abrunden, damit es lesbar bleibt
    IF p_break_started_at IS NULL THEN
      v_break_start := v_break_start
        - make_interval(mins => (EXTRACT(MINUTE FROM v_break_start)::int % 5));
    END IF;
    v_break_end := v_break_start + make_interval(mins => v_break_minutes);
    IF v_break_start < p_started_at OR v_break_end > p_ended_at THEN
      RAISE EXCEPTION 'PUNCH_MANUAL_BREAK_OUTSIDE';
    END IF;
  END IF;

  -- Arbeit vor der Pause (bzw. ganzer Block ohne Pause)
  IF v_break_minutes = 0 OR v_break_start > p_started_at THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      project_work_line_id, started_at, ended_at, note
    )
    VALUES (
      v_tenant_id, v_session_id, p_employee_id,
      CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
      p_project_id, v_work_line_id,
      p_started_at,
      CASE WHEN v_break_minutes > 0 THEN v_break_start ELSE p_ended_at END,
      p_note
    );
  END IF;

  IF v_break_minutes > 0 THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      started_at, ended_at
    )
    VALUES (
      v_tenant_id, v_session_id, p_employee_id, 'BREAK', NULL,
      v_break_start, v_break_end
    );

    -- Arbeit nach der Pause
    IF v_break_end < p_ended_at THEN
      INSERT INTO public.hr_core_work_session_segments (
        tenant_id, session_id, employee_id, segment_type, project_id,
        project_work_line_id, started_at, ended_at, note
      )
      VALUES (
        v_tenant_id, v_session_id, p_employee_id,
        CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
        p_project_id, v_work_line_id,
        v_break_end, p_ended_at, p_note
      );
    END IF;
  END IF;

  BEGIN
    PERFORM public.hr_punch_book_day(p_employee_id, p_work_date);
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM NOT IN ('PUNCH_SESSION_STILL_OPEN', 'PUNCH_NOTHING_TO_BOOK') THEN
        RAISE;
      END IF;
  END;

  RETURN v_session_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.hr_punch_manual_update(
  p_session_id uuid,
  p_started_at timestamp with time zone,
  p_ended_at timestamp with time zone,
  p_break_minutes integer,
  p_project_id uuid,
  p_note text,
  p_project_work_line_id uuid DEFAULT NULL,
  p_break_started_at timestamp with time zone DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_employee_id uuid;
  v_work_date date;
  v_tenant_id uuid;
  v_break_minutes integer;
  v_break_start timestamptz;
  v_break_end timestamptz;
  v_work_line_id uuid;
BEGIN
  SELECT employee_id, work_date, tenant_id
    INTO v_employee_id, v_work_date, v_tenant_id
  FROM public.hr_core_work_sessions
  WHERE id = p_session_id
    AND origin = 'manual';

  IF v_employee_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_NOT_FOUND';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.hr_core_employees e
    WHERE e.id = v_employee_id
      AND e.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'PUNCH_FORBIDDEN';
  END IF;

  v_break_minutes := COALESCE(p_break_minutes, 0);
  v_work_line_id := CASE WHEN p_project_id IS NULL THEN NULL ELSE p_project_work_line_id END;
  PERFORM public.project_work_line_assert_bookable(p_project_id, v_work_line_id);

  IF p_started_at IS NULL OR p_ended_at IS NULL OR p_ended_at <= p_started_at THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_INVALID_RANGE';
  END IF;

  IF v_break_minutes < 0
     OR (v_break_minutes::numeric * 60000) >= (EXTRACT(EPOCH FROM (p_ended_at - p_started_at)) * 1000) THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_BREAK_TOO_LONG';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.hr_core_work_session_segments seg
    WHERE seg.employee_id = v_employee_id
      AND seg.session_id <> p_session_id
      AND tstzrange(seg.started_at, COALESCE(seg.ended_at, now()), '[)')
          && tstzrange(p_started_at, p_ended_at, '[)')
  ) THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_OVERLAP';
  END IF;

  UPDATE public.hr_core_work_sessions
  SET
    started_at = p_started_at,
    ended_at = p_ended_at,
    break_minutes = v_break_minutes,
    note = p_note
  WHERE id = p_session_id;

  DELETE FROM public.hr_core_work_session_segments
  WHERE session_id = p_session_id;

  -- Pause in die Mitte der Arbeitszeit legen (oder ab der übergebenen Uhrzeit), nicht ans Ende.
  IF v_break_minutes > 0 THEN
    v_break_start := COALESCE(
      p_break_started_at,
      date_trunc('minute', p_started_at
        + ((p_ended_at - p_started_at) - make_interval(mins => v_break_minutes)) / 2)
    );
    -- auf 5 Minuten abrunden, damit es lesbar bleibt
    IF p_break_started_at IS NULL THEN
      v_break_start := v_break_start
        - make_interval(mins => (EXTRACT(MINUTE FROM v_break_start)::int % 5));
    END IF;
    v_break_end := v_break_start + make_interval(mins => v_break_minutes);
    IF v_break_start < p_started_at OR v_break_end > p_ended_at THEN
      RAISE EXCEPTION 'PUNCH_MANUAL_BREAK_OUTSIDE';
    END IF;
  END IF;

  -- Arbeit vor der Pause (bzw. ganzer Block ohne Pause)
  IF v_break_minutes = 0 OR v_break_start > p_started_at THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      project_work_line_id, started_at, ended_at, note
    )
    VALUES (
      v_tenant_id, p_session_id, v_employee_id,
      CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
      p_project_id, v_work_line_id,
      p_started_at,
      CASE WHEN v_break_minutes > 0 THEN v_break_start ELSE p_ended_at END,
      p_note
    );
  END IF;

  IF v_break_minutes > 0 THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      started_at, ended_at
    )
    VALUES (
      v_tenant_id, p_session_id, v_employee_id, 'BREAK', NULL,
      v_break_start, v_break_end
    );

    -- Arbeit nach der Pause
    IF v_break_end < p_ended_at THEN
      INSERT INTO public.hr_core_work_session_segments (
        tenant_id, session_id, employee_id, segment_type, project_id,
        project_work_line_id, started_at, ended_at, note
      )
      VALUES (
        v_tenant_id, p_session_id, v_employee_id,
        CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
        p_project_id, v_work_line_id,
        v_break_end, p_ended_at, p_note
      );
    END IF;
  END IF;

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

REVOKE ALL ON FUNCTION public.hr_punch_manual_entry(uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid, timestamp with time zone) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hr_punch_manual_update(uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid, timestamp with time zone) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hr_punch_manual_entry(uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid, timestamp with time zone) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_manual_update(uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid, timestamp with time zone) TO authenticated;
