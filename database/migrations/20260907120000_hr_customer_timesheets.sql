-- Self-service timesheets: session origin, signed snapshots, manual RPCs, storage.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. origin on live punch sessions (existing rows stay 'punch')
-- ---------------------------------------------------------------------------

ALTER TABLE public.hr_core_work_sessions
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'punch';

ALTER TABLE public.hr_core_work_sessions
  DROP CONSTRAINT IF EXISTS hr_core_work_sessions_origin_check;

ALTER TABLE public.hr_core_work_sessions
  ADD CONSTRAINT hr_core_work_sessions_origin_check
  CHECK (origin IN ('punch', 'manual'));

COMMENT ON COLUMN public.hr_core_work_sessions.origin IS
  'punch = clock session; manual = self-service full-row entry.';

-- origin must stay frozen: UPDATE policy would otherwise allow punch → manual,
-- then DELETE policy (origin = 'manual') would drop the session and CASCADE segments.
CREATE OR REPLACE FUNCTION public.hr_core_work_sessions_freeze_origin()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.origin IS DISTINCT FROM OLD.origin THEN
    RAISE EXCEPTION 'PUNCH_ORIGIN_IMMUTABLE';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hr_core_work_sessions_freeze_origin
  ON public.hr_core_work_sessions;
CREATE TRIGGER trg_hr_core_work_sessions_freeze_origin
  BEFORE UPDATE ON public.hr_core_work_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.hr_core_work_sessions_freeze_origin();

-- Manual rewrite/delete under SECURITY INVOKER needs DELETE + RLS.
GRANT DELETE ON TABLE public.hr_core_work_sessions TO authenticated;
GRANT DELETE ON TABLE public.hr_core_work_session_segments TO authenticated;

DROP POLICY IF EXISTS hr_work_sessions_manual_delete ON public.hr_core_work_sessions;
CREATE POLICY hr_work_sessions_manual_delete ON public.hr_core_work_sessions
  FOR DELETE USING (
    origin = 'manual'
    AND (
      employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
      OR tenant_id = public.current_tenant_id()
    )
  );

DROP POLICY IF EXISTS hr_work_segments_manual_delete ON public.hr_core_work_session_segments;
CREATE POLICY hr_work_segments_manual_delete ON public.hr_core_work_session_segments
  FOR DELETE USING (
    EXISTS (
      SELECT 1
      FROM public.hr_core_work_sessions s
      WHERE s.id = session_id
        AND s.origin = 'manual'
    )
    AND (
      employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
      OR tenant_id = public.current_tenant_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Immutable signed customer timesheet snapshots
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.hr_customer_timesheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL
    REFERENCES public.hr_core_employees(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL
    REFERENCES finance.customers(id) ON DELETE RESTRICT,
  period_year integer NOT NULL,
  period_month integer NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'signed',
  lines_snapshot jsonb NOT NULL,
  content_fingerprint text NOT NULL,
  pdf_path text NOT NULL,
  customer_signed_at timestamptz NOT NULL,
  employee_signed_at timestamptz NOT NULL,
  customer_signature_path text NOT NULL,
  employee_signature_path text NOT NULL,
  signed_by_user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_customer_timesheets_status_signed CHECK (status = 'signed'),
  CONSTRAINT hr_customer_timesheets_period_month_check CHECK (period_month BETWEEN 1 AND 12),
  CONSTRAINT hr_customer_timesheets_version_check CHECK (version >= 1),
  CONSTRAINT hr_customer_timesheets_unique_version UNIQUE (
    tenant_id, employee_id, customer_id, period_year, period_month, version
  )
);

COMMENT ON TABLE public.hr_customer_timesheets IS
  'Immutable signed customer timesheet snapshots. Live edits create a new version.';

ALTER TABLE public.hr_customer_timesheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hr_customer_timesheets_own_or_tenant_select ON public.hr_customer_timesheets;
CREATE POLICY hr_customer_timesheets_own_or_tenant_select ON public.hr_customer_timesheets
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

DROP POLICY IF EXISTS hr_customer_timesheets_own_or_tenant_insert ON public.hr_customer_timesheets;
CREATE POLICY hr_customer_timesheets_own_or_tenant_insert ON public.hr_customer_timesheets
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.hr_core_employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

GRANT SELECT, INSERT ON TABLE public.hr_customer_timesheets TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Manual entry RPCs (SECURITY INVOKER — existing punch RLS applies)
--    Overload: existing hr_punch_manual_entry(uuid, time, time, text, uuid) stays.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.hr_punch_manual_entry(
  p_employee_id uuid,
  p_work_date date,
  p_started_at timestamp with time zone,
  p_ended_at timestamp with time zone,
  p_break_minutes integer,
  p_project_id uuid,
  p_note text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_tenant_id uuid;
  v_session_id uuid;
  v_break_minutes integer;
  v_work_end timestamptz;
BEGIN
  SELECT tenant_id INTO v_tenant_id
  FROM public.hr_core_employees
  WHERE id = p_employee_id;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_EMPLOYEE_NOT_FOUND';
  END IF;

  v_break_minutes := COALESCE(p_break_minutes, 0);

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
      AND seg.ended_at IS NOT NULL
      AND tstzrange(seg.started_at, seg.ended_at, '[)') && tstzrange(p_started_at, p_ended_at, '[)')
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

  v_work_end := p_ended_at;
  IF v_break_minutes > 0 THEN
    v_work_end := p_ended_at - make_interval(mins => v_break_minutes);
  END IF;

  INSERT INTO public.hr_core_work_session_segments (
    tenant_id, session_id, employee_id, segment_type, project_id,
    started_at, ended_at, note
  )
  VALUES (
    v_tenant_id,
    v_session_id,
    p_employee_id,
    CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
    p_project_id,
    p_started_at,
    v_work_end,
    p_note
  );

  IF v_break_minutes > 0 THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      started_at, ended_at
    )
    VALUES (
      v_tenant_id, v_session_id, p_employee_id, 'BREAK', NULL,
      v_work_end, p_ended_at
    );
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
  p_note text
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
  v_work_end timestamptz;
BEGIN
  SELECT employee_id, work_date, tenant_id
    INTO v_employee_id, v_work_date, v_tenant_id
  FROM public.hr_core_work_sessions
  WHERE id = p_session_id
    AND origin = 'manual';

  IF v_employee_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_NOT_FOUND';
  END IF;

  v_break_minutes := COALESCE(p_break_minutes, 0);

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
      AND seg.ended_at IS NOT NULL
      AND seg.session_id <> p_session_id
      AND tstzrange(seg.started_at, seg.ended_at, '[)') && tstzrange(p_started_at, p_ended_at, '[)')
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

  v_work_end := p_ended_at;
  IF v_break_minutes > 0 THEN
    v_work_end := p_ended_at - make_interval(mins => v_break_minutes);
  END IF;

  INSERT INTO public.hr_core_work_session_segments (
    tenant_id, session_id, employee_id, segment_type, project_id,
    started_at, ended_at, note
  )
  VALUES (
    v_tenant_id,
    p_session_id,
    v_employee_id,
    CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
    p_project_id,
    p_started_at,
    v_work_end,
    p_note
  );

  IF v_break_minutes > 0 THEN
    INSERT INTO public.hr_core_work_session_segments (
      tenant_id, session_id, employee_id, segment_type, project_id,
      started_at, ended_at
    )
    VALUES (
      v_tenant_id, p_session_id, v_employee_id, 'BREAK', NULL,
      v_work_end, p_ended_at
    );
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

CREATE OR REPLACE FUNCTION public.hr_punch_manual_delete(p_session_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_employee_id uuid;
  v_work_date date;
BEGIN
  SELECT employee_id, work_date
    INTO v_employee_id, v_work_date
  FROM public.hr_core_work_sessions
  WHERE id = p_session_id
    AND origin = 'manual';

  IF v_employee_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_MANUAL_NOT_FOUND';
  END IF;

  DELETE FROM public.hr_core_work_sessions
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

REVOKE ALL ON FUNCTION public.hr_punch_manual_entry(
  uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hr_punch_manual_update(
  uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hr_punch_manual_delete(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.hr_punch_manual_entry(
  uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_manual_update(
  uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_manual_delete(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Storage bucket hr-timesheets
--    Path: {tenant}/{employee}/{customer}/{year}-{month}/v{n}.pdf
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hr-timesheets',
  'hr-timesheets',
  false,
  10485760,
  ARRAY['application/pdf', 'image/png']::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS hr_timesheets_storage_select ON storage.objects;
CREATE POLICY hr_timesheets_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'hr-timesheets'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND (
      split_part(name, '/', 2) IN (
        SELECT e.id::text
        FROM public.hr_core_employees e
        WHERE e.user_id = auth.uid()
      )
      OR split_part(name, '/', 1) = public.current_tenant_id()::text
    )
  );

DROP POLICY IF EXISTS hr_timesheets_storage_insert ON storage.objects;
CREATE POLICY hr_timesheets_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'hr-timesheets'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND (
      split_part(name, '/', 2) IN (
        SELECT e.id::text
        FROM public.hr_core_employees e
        WHERE e.user_id = auth.uid()
      )
      OR split_part(name, '/', 1) = public.current_tenant_id()::text
    )
  );

COMMIT;
