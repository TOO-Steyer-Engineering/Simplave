-- =====================================================
-- Punch clock (Stempeluhr) for time tracking
--
-- Live clock-in/clock-out sessions with project segments.
-- Time not assigned to a project stays in INTERNAL segments
-- ("erst auf Intern buchen") and can be reassigned later.
-- Booking a day aggregates all closed sessions into the
-- existing public.hr_core_time_entries day row so payroll,
-- overtime balances and approvals keep working unchanged.
-- =====================================================

-- ─────────────────────────────────────────────────────
-- Work sessions (one clock-in .. clock-out span)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_core_work_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT (now())::date,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  break_minutes int NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'BOOKED')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX IF NOT EXISTS idx_hr_work_sessions_tenant_date
  ON public.hr_core_work_sessions (tenant_id, work_date);
CREATE INDEX IF NOT EXISTS idx_hr_work_sessions_employee_date
  ON public.hr_core_work_sessions (employee_id, work_date);
-- At most one running session per employee
CREATE UNIQUE INDEX IF NOT EXISTS idx_hr_work_sessions_one_open
  ON public.hr_core_work_sessions (employee_id)
  WHERE ended_at IS NULL;

-- ─────────────────────────────────────────────────────
-- Session segments (project / internal / break spans)
-- project_id NULL + INTERNAL = noch nicht zugeordnete Zeit
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hr_core_work_session_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.hr_core_work_sessions(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,
  segment_type text NOT NULL DEFAULT 'INTERNAL'
    CHECK (segment_type IN ('INTERNAL', 'PROJECT', 'BREAK')),
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ended_at IS NULL OR ended_at >= started_at),
  CHECK (segment_type <> 'PROJECT' OR project_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_hr_work_segments_session
  ON public.hr_core_work_session_segments (session_id);
CREATE INDEX IF NOT EXISTS idx_hr_work_segments_employee
  ON public.hr_core_work_session_segments (employee_id, started_at);
CREATE INDEX IF NOT EXISTS idx_hr_work_segments_project
  ON public.hr_core_work_session_segments (tenant_id, project_id)
  WHERE project_id IS NOT NULL;
-- Unassigned internal time is what the reassignment worklist queries
CREATE INDEX IF NOT EXISTS idx_hr_work_segments_internal
  ON public.hr_core_work_session_segments (tenant_id, started_at)
  WHERE segment_type = 'INTERNAL';
-- At most one running segment per session
CREATE UNIQUE INDEX IF NOT EXISTS idx_hr_work_segments_one_open
  ON public.hr_core_work_session_segments (session_id)
  WHERE ended_at IS NULL;

DROP TRIGGER IF EXISTS set_updated_at_hr_work_sessions ON public.hr_core_work_sessions;
CREATE TRIGGER set_updated_at_hr_work_sessions
  BEFORE UPDATE ON public.hr_core_work_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_hr_work_segments ON public.hr_core_work_session_segments;
CREATE TRIGGER set_updated_at_hr_work_segments
  BEFORE UPDATE ON public.hr_core_work_session_segments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- RLS (same pattern as hr_core_time_entries: own rows via
-- the linked employee record, or anything within the tenant)
-- ─────────────────────────────────────────────────────
ALTER TABLE public.hr_core_work_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_core_work_session_segments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hr_work_sessions_own_or_tenant_select ON public.hr_core_work_sessions;
CREATE POLICY hr_work_sessions_own_or_tenant_select ON public.hr_core_work_sessions
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_work_sessions_own_or_tenant_insert ON public.hr_core_work_sessions;
CREATE POLICY hr_work_sessions_own_or_tenant_insert ON public.hr_core_work_sessions
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_work_sessions_own_or_tenant_update ON public.hr_core_work_sessions;
CREATE POLICY hr_work_sessions_own_or_tenant_update ON public.hr_core_work_sessions
  FOR UPDATE USING (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_work_segments_own_or_tenant_select ON public.hr_core_work_session_segments;
CREATE POLICY hr_work_segments_own_or_tenant_select ON public.hr_core_work_session_segments
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_work_segments_own_or_tenant_insert ON public.hr_core_work_session_segments;
CREATE POLICY hr_work_segments_own_or_tenant_insert ON public.hr_core_work_session_segments
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_work_segments_own_or_tenant_update ON public.hr_core_work_session_segments;
CREATE POLICY hr_work_segments_own_or_tenant_update ON public.hr_core_work_session_segments
  FOR UPDATE USING (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

GRANT SELECT, INSERT, UPDATE ON public.hr_core_work_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.hr_core_work_session_segments TO authenticated;

-- ─────────────────────────────────────────────────────
-- Punch operations (RPC, SECURITY INVOKER so RLS applies)
-- ─────────────────────────────────────────────────────

-- Current punch state for an employee: running session + segment.
CREATE OR REPLACE FUNCTION public.hr_punch_status(p_employee_id uuid)
RETURNS json
LANGUAGE sql
STABLE
AS $$
  SELECT json_build_object(
    'session', (
      SELECT row_to_json(s) FROM (
        SELECT id, work_date, started_at, note
        FROM public.hr_core_work_sessions
        WHERE employee_id = p_employee_id AND ended_at IS NULL
      ) s
    ),
    'segment', (
      SELECT row_to_json(g) FROM (
        SELECT sg.id, sg.segment_type, sg.project_id, sg.started_at, sg.note
        FROM public.hr_core_work_session_segments sg
        JOIN public.hr_core_work_sessions ws ON ws.id = sg.session_id
        WHERE ws.employee_id = p_employee_id
          AND ws.ended_at IS NULL
          AND sg.ended_at IS NULL
      ) g
    )
  );
$$;

-- Clock in: opens a session and its first segment.
CREATE OR REPLACE FUNCTION public.hr_punch_clock_in(
  p_employee_id uuid,
  p_project_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hr_core_work_sessions
    WHERE employee_id = p_employee_id AND ended_at IS NULL
  ) THEN
    RAISE EXCEPTION 'PUNCH_ALREADY_CLOCKED_IN';
  END IF;

  INSERT INTO public.hr_core_work_sessions (employee_id)
  VALUES (p_employee_id)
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

-- Zwischenerfassung: close the running segment, open the next one
-- (switch to a project, back to internal, or into a break).
CREATE OR REPLACE FUNCTION public.hr_punch_switch_segment(
  p_employee_id uuid,
  p_segment_type text,
  p_project_id uuid DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id uuid;
  v_segment_id uuid;
BEGIN
  SELECT id INTO v_session_id
  FROM public.hr_core_work_sessions
  WHERE employee_id = p_employee_id AND ended_at IS NULL;

  IF v_session_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_NOT_CLOCKED_IN';
  END IF;

  IF p_segment_type NOT IN ('INTERNAL', 'PROJECT', 'BREAK') THEN
    RAISE EXCEPTION 'PUNCH_INVALID_SEGMENT_TYPE';
  END IF;
  IF p_segment_type = 'PROJECT' AND p_project_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_PROJECT_REQUIRED';
  END IF;

  UPDATE public.hr_core_work_session_segments
  SET ended_at = now()
  WHERE session_id = v_session_id AND ended_at IS NULL;

  INSERT INTO public.hr_core_work_session_segments (session_id, employee_id, segment_type, project_id, note)
  VALUES (
    v_session_id,
    p_employee_id,
    p_segment_type,
    CASE WHEN p_segment_type = 'PROJECT' THEN p_project_id ELSE NULL END,
    p_note
  )
  RETURNING id INTO v_segment_id;

  RETURN v_segment_id;
END;
$$;

-- Clock out: closes the running segment and the session,
-- stores the accumulated break minutes on the session.
CREATE OR REPLACE FUNCTION public.hr_punch_clock_out(p_employee_id uuid)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id uuid;
  v_break_minutes int;
BEGIN
  SELECT id INTO v_session_id
  FROM public.hr_core_work_sessions
  WHERE employee_id = p_employee_id AND ended_at IS NULL;

  IF v_session_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_NOT_CLOCKED_IN';
  END IF;

  UPDATE public.hr_core_work_session_segments
  SET ended_at = now()
  WHERE session_id = v_session_id AND ended_at IS NULL;

  SELECT COALESCE(
    ROUND(SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60.0))::int, 0)
  INTO v_break_minutes
  FROM public.hr_core_work_session_segments
  WHERE session_id = v_session_id AND segment_type = 'BREAK';

  UPDATE public.hr_core_work_sessions
  SET ended_at = now(), status = 'CLOSED', break_minutes = v_break_minutes
  WHERE id = v_session_id;

  RETURN v_session_id;
END;
$$;

-- Tagesabschluss: aggregates all closed sessions of a day into the
-- existing day-based hr_core_time_entries row (payroll/overtime source).
-- Unassigned internal time simply stays internal in the segments.
CREATE OR REPLACE FUNCTION public.hr_punch_book_day(
  p_employee_id uuid,
  p_work_date date
)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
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

  SELECT
    tenant_id,
    MIN(started_at)::time,
    MAX(ended_at)::time,
    COALESCE(SUM(break_minutes), 0),
    COALESCE(SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 3600.0), 0)
  INTO v_tenant_id, v_start, v_end, v_break_minutes, v_gross_hours
  FROM public.hr_core_work_sessions
  WHERE employee_id = p_employee_id
    AND work_date = p_work_date
    AND status IN ('CLOSED', 'BOOKED')
  GROUP BY tenant_id;

  IF v_tenant_id IS NULL THEN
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

-- Nachträgliche Zuordnung: move a closed internal segment onto a project
-- (or detach a project segment back to internal with NULL).
CREATE OR REPLACE FUNCTION public.hr_punch_reassign_segment(
  p_segment_id uuid,
  p_project_id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_updated int;
BEGIN
  UPDATE public.hr_core_work_session_segments
  SET
    project_id = p_project_id,
    segment_type = CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END
  WHERE id = p_segment_id
    AND segment_type IN ('INTERNAL', 'PROJECT')
    AND ended_at IS NOT NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RAISE EXCEPTION 'PUNCH_SEGMENT_NOT_REASSIGNABLE';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.hr_punch_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_clock_in(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_switch_segment(uuid, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_clock_out(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_book_day(uuid, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_reassign_segment(uuid, uuid) TO authenticated;
