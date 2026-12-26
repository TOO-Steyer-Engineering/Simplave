-- Project work lines: snapshot of offer items (no prices), bookable from
-- punch segments and planning entries. Hidden lines are crew-invisible.

BEGIN;

CREATE TABLE IF NOT EXISTS public.project_work_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  source_offer_item_id uuid REFERENCES finance.offer_items(id) ON DELETE SET NULL,
  milestone_id uuid REFERENCES public.project_milestones(id) ON DELETE SET NULL,
  position integer NOT NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1,
  unit text,
  is_visible_to_crew boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS project_work_lines_source_offer_item_uidx
  ON public.project_work_lines (project_id, source_offer_item_id)
  WHERE source_offer_item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS project_work_lines_project_position_idx
  ON public.project_work_lines (tenant_id, project_id, position);

DROP TRIGGER IF EXISTS set_updated_at_project_work_lines ON public.project_work_lines;
CREATE TRIGGER set_updated_at_project_work_lines
  BEFORE UPDATE ON public.project_work_lines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.project_work_lines_guard_visibility()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_visible_to_crew IS DISTINCT FROM OLD.is_visible_to_crew
     AND NOT public.has_permission('projects.manage') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_project_work_lines_guard_visibility ON public.project_work_lines;
CREATE TRIGGER trg_project_work_lines_guard_visibility
  BEFORE UPDATE ON public.project_work_lines
  FOR EACH ROW EXECUTE FUNCTION public.project_work_lines_guard_visibility();

GRANT SELECT, INSERT, UPDATE ON public.project_work_lines TO authenticated;
ALTER TABLE public.project_work_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_work_lines_select ON public.project_work_lines;
CREATE POLICY project_work_lines_select ON public.project_work_lines
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      is_visible_to_crew
      OR public.has_permission('projects.manage')
    )
  );

DROP POLICY IF EXISTS project_work_lines_insert ON public.project_work_lines;
CREATE POLICY project_work_lines_insert ON public.project_work_lines
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.write')
      OR public.has_permission('projects.manage')
    )
  );

DROP POLICY IF EXISTS project_work_lines_update ON public.project_work_lines;
CREATE POLICY project_work_lines_update ON public.project_work_lines
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.write')
      OR public.has_permission('projects.manage')
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.write')
      OR public.has_permission('projects.manage')
    )
  );

CREATE OR REPLACE FUNCTION public.projects_import_offer_work_lines(p_project_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, finance
AS $$
DECLARE
  v_tenant uuid;
  v_offer_id uuid;
  v_inserted integer := 0;
BEGIN
  v_tenant := public.current_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_not_set';
  END IF;
  IF NOT (
    public.has_permission('projects.write')
    OR public.has_permission('projects.manage')
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id AND p.tenant_id = v_tenant
  ) THEN
    RAISE EXCEPTION 'unknown_project';
  END IF;

  SELECT o.id INTO v_offer_id
  FROM finance.offers o
  WHERE o.tenant_id = v_tenant AND o.project_id = p_project_id
  ORDER BY o.created_at DESC
  LIMIT 1;

  IF v_offer_id IS NULL THEN
    RETURN 0;
  END IF;

  INSERT INTO public.project_work_lines (
    tenant_id, project_id, source_offer_item_id, position, title, description, quantity, unit
  )
  SELECT
    v_tenant,
    p_project_id,
    oi.id,
    oi.position,
    COALESCE(
      NULLIF(btrim(oi.title), ''),
      NULLIF(left(btrim(COALESCE(oi.description, '')), 120), ''),
      'Position ' || oi.position::text
    ),
    oi.description,
    COALESCE(oi.quantity, 1),
    oi.unit
  FROM finance.offer_items oi
  WHERE oi.offer_id = v_offer_id
    AND oi.tenant_id = v_tenant
    AND NOT EXISTS (
      SELECT 1
      FROM public.project_work_lines wl
      WHERE wl.project_id = p_project_id
        AND wl.source_offer_item_id = oi.id
    );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.projects_import_offer_work_lines(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.projects_import_offer_work_lines(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.projects_set_finance_document_links(
  p_project_id uuid,
  p_offer_id uuid DEFAULT NULL,
  p_order_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, finance
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public.current_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_not_set';
  END IF;
  IF NOT public.has_permission('projects.manage') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id AND p.tenant_id = v_tenant
  ) THEN
    RAISE EXCEPTION 'unknown_project';
  END IF;

  IF p_offer_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM finance.offers o
      WHERE o.id = p_offer_id AND o.tenant_id = v_tenant
    ) THEN
      RAISE EXCEPTION 'unknown_offer';
    END IF;
    UPDATE finance.offers
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id AND id IS DISTINCT FROM p_offer_id;
    UPDATE finance.offers
      SET project_id = p_project_id
      WHERE id = p_offer_id AND tenant_id = v_tenant;
    PERFORM public.projects_import_offer_work_lines(p_project_id);
  ELSE
    UPDATE finance.offers
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id;
  END IF;

  IF p_order_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM finance.orders o
      WHERE o.id = p_order_id AND o.tenant_id = v_tenant
    ) THEN
      RAISE EXCEPTION 'unknown_order';
    END IF;
    UPDATE finance.orders
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id AND id IS DISTINCT FROM p_order_id;
    UPDATE finance.orders
      SET project_id = p_project_id
      WHERE id = p_order_id AND tenant_id = v_tenant;
  ELSE
    UPDATE finance.orders
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id;
  END IF;
END;
$$;

ALTER TABLE public.hr_core_work_session_segments
  ADD COLUMN IF NOT EXISTS project_work_line_id uuid
    REFERENCES public.project_work_lines(id) ON DELETE SET NULL;

ALTER TABLE public.hr_core_work_session_segments
  DROP CONSTRAINT IF EXISTS hr_core_work_session_segments_work_line_project_chk;
ALTER TABLE public.hr_core_work_session_segments
  ADD CONSTRAINT hr_core_work_session_segments_work_line_project_chk
  CHECK (project_work_line_id IS NULL OR project_id IS NOT NULL);

ALTER TABLE public.planning_entries
  ADD COLUMN IF NOT EXISTS project_work_line_id uuid
    REFERENCES public.project_work_lines(id) ON DELETE SET NULL;

ALTER TABLE public.planning_entries
  DROP CONSTRAINT IF EXISTS planning_entries_work_line_project_chk;
ALTER TABLE public.planning_entries
  ADD CONSTRAINT planning_entries_work_line_project_chk
  CHECK (project_work_line_id IS NULL OR project_id IS NOT NULL);

CREATE OR REPLACE FUNCTION public.project_work_line_assert_bookable(
  p_project_id uuid,
  p_work_line_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_line public.project_work_lines%ROWTYPE;
BEGIN
  IF p_work_line_id IS NULL THEN
    RETURN;
  END IF;
  IF p_project_id IS NULL THEN
    RAISE EXCEPTION 'PUNCH_WORK_LINE_PROJECT_REQUIRED';
  END IF;
  SELECT * INTO v_line
  FROM public.project_work_lines
  WHERE id = p_work_line_id;
  IF v_line.id IS NULL
     OR v_line.tenant_id IS DISTINCT FROM public.current_tenant_id()
     OR v_line.project_id IS DISTINCT FROM p_project_id THEN
    RAISE EXCEPTION 'PUNCH_WORK_LINE_INVALID';
  END IF;
  IF NOT v_line.is_visible_to_crew THEN
    RAISE EXCEPTION 'PUNCH_WORK_LINE_HIDDEN';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.project_work_line_assert_bookable(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.project_work_line_assert_bookable(uuid, uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.hr_punch_manual_entry(
  uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text
);
CREATE FUNCTION public.hr_punch_manual_entry(
  p_employee_id uuid,
  p_work_date date,
  p_started_at timestamp with time zone,
  p_ended_at timestamp with time zone,
  p_break_minutes integer,
  p_project_id uuid,
  p_note text,
  p_project_work_line_id uuid DEFAULT NULL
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
  v_work_end timestamptz;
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

  v_work_end := p_ended_at;
  IF v_break_minutes > 0 THEN
    v_work_end := p_ended_at - make_interval(mins => v_break_minutes);
  END IF;

  INSERT INTO public.hr_core_work_session_segments (
    tenant_id, session_id, employee_id, segment_type, project_id,
    project_work_line_id, started_at, ended_at, note
  )
  VALUES (
    v_tenant_id,
    v_session_id,
    p_employee_id,
    CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
    p_project_id,
    v_work_line_id,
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

DROP FUNCTION IF EXISTS public.hr_punch_manual_update(
  uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text
);
CREATE FUNCTION public.hr_punch_manual_update(
  p_session_id uuid,
  p_started_at timestamp with time zone,
  p_ended_at timestamp with time zone,
  p_break_minutes integer,
  p_project_id uuid,
  p_note text,
  p_project_work_line_id uuid DEFAULT NULL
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

  v_work_end := p_ended_at;
  IF v_break_minutes > 0 THEN
    v_work_end := p_ended_at - make_interval(mins => v_break_minutes);
  END IF;

  INSERT INTO public.hr_core_work_session_segments (
    tenant_id, session_id, employee_id, segment_type, project_id,
    project_work_line_id, started_at, ended_at, note
  )
  VALUES (
    v_tenant_id,
    p_session_id,
    v_employee_id,
    CASE WHEN p_project_id IS NULL THEN 'INTERNAL' ELSE 'PROJECT' END,
    p_project_id,
    v_work_line_id,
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

DROP FUNCTION IF EXISTS public.hr_punch_switch_segment(uuid, text, uuid, text);
CREATE FUNCTION public.hr_punch_switch_segment(
  p_employee_id uuid,
  p_segment_type text,
  p_project_id uuid DEFAULT NULL,
  p_note text DEFAULT NULL,
  p_project_work_line_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id uuid;
  v_segment_id uuid;
  v_work_line_id uuid;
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

  v_work_line_id := CASE WHEN p_segment_type = 'PROJECT' THEN p_project_work_line_id ELSE NULL END;
  IF p_segment_type = 'PROJECT' THEN
    PERFORM public.project_work_line_assert_bookable(p_project_id, v_work_line_id);
  END IF;

  UPDATE public.hr_core_work_session_segments
  SET ended_at = now()
  WHERE session_id = v_session_id AND ended_at IS NULL;

  INSERT INTO public.hr_core_work_session_segments (
    session_id, employee_id, segment_type, project_id, project_work_line_id, note
  )
  VALUES (
    v_session_id,
    p_employee_id,
    p_segment_type,
    CASE WHEN p_segment_type = 'PROJECT' THEN p_project_id ELSE NULL END,
    v_work_line_id,
    p_note
  )
  RETURNING id INTO v_segment_id;

  RETURN v_segment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.hr_punch_manual_entry(
  uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hr_punch_manual_update(
  uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hr_punch_switch_segment(uuid, text, uuid, text, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.hr_punch_manual_entry(
  uuid, date, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_manual_update(
  uuid, timestamp with time zone, timestamp with time zone, integer, uuid, text, uuid
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hr_punch_switch_segment(uuid, text, uuid, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.project_calendar_fetch_v2_impl(
  p_context_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_people_filter text,
  p_filter_mode text,
  p_type_code text,
  p_filter_project_id uuid,
  p_project_null_only boolean
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
declare
  v_tenant_id uuid;
  v_mode text := upper(coalesce(p_filter_mode, 'ALL'));
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'ERR_TENANT_REQUIRED';
  end if;

  return (
    with
    sys_type as (
      select id, code, coalesce(allows_project,false) as allows_project
      from public.system_planning_types
      where code = p_type_code
      limit 1
    ),
    proj_sys as (
      select id, code
      from public.system_planning_types
      where code in ('PROJECT','OFFICE','HOME_OFFICE','SITE')
    ),
    sickvac_sys as (
      select id, code
      from public.system_planning_types
      where code in ('SICK','VACATION')
    ),

    base_entries as (
      select
        pe.id,
        pe.start_date,
        pe.end_date,
        pe.employee_id,
        pe.project_id,
        pe.project_work_line_id,
        pe.type_kind,
        pe.system_type_id,
        pe.custom_type_id,
        pe.note,
        pe.cost_center_id,
        pe.planned_hours
      from public.planning_entries pe
      where pe.tenant_id = v_tenant_id
        and daterange(pe.start_date, pe.end_date, '[]')
            && daterange(p_date_from, p_date_to, '[]')
    ),

    project_entries_all as (
      select
        be.employee_id,
        be.start_date,
        be.project_id
      from base_entries be
      where be.employee_id is not null
        and be.system_type_id in (select id from proj_sys)
        and be.project_id is not null
    ),

    nearest_project as (
      select
        be.id,
        be.employee_id,
        coalesce(
          (
            select pef.project_id
            from project_entries_all pef
            where pef.employee_id = be.employee_id
              and pef.start_date = (
                select min(pef2.start_date)
                from project_entries_all pef2
                where pef2.employee_id = be.employee_id
                  and pef2.start_date > be.start_date
              )
            limit 1
          ),
          (
            select pep.project_id
            from project_entries_all pep
            where pep.employee_id = be.employee_id
              and pep.start_date = (
                select max(pep2.start_date)
                from project_entries_all pep2
                where pep2.employee_id = be.employee_id
                  and pep2.start_date < be.start_date
              )
            limit 1
          )
        ) as nearest_project_id
      from base_entries be
      where be.employee_id is not null
    ),

    filtered_entries as (
      select be.*
      from base_entries be
      left join nearest_project np
        on np.id = be.id
      where
        case
          when v_mode = 'ALL' then true

          when v_mode = 'TYPE' then (
            be.system_type_id = (select id from sys_type)
            and (
              (select allows_project from sys_type) = false
              or (
                (select allows_project from sys_type) = true
                and (
                  (p_project_null_only = true and be.project_id is null)
                  or (p_project_null_only = false and p_filter_project_id is not null and be.project_id = p_filter_project_id)
                  or (p_project_null_only = false and p_filter_project_id is null)
                )
              )
            )
          )

          when v_mode = 'PROJECT' then (
            (
              be.system_type_id in (select id from proj_sys)
              and (
                p_filter_project_id is null
                or be.project_id = p_filter_project_id
              )
            )
            or
            (
              be.system_type_id in (select id from sickvac_sys)
              and be.employee_id is not null
              and np.nearest_project_id is not null
              and (
                p_filter_project_id is null
                or np.nearest_project_id = p_filter_project_id
              )
            )
          )

          else true
        end
    ),

    matching_people as (
      select distinct fe.employee_id
      from filtered_entries fe
      where fe.employee_id is not null
    ),

    people as (
      select
        p.kind,
        coalesce(p.employee_id, p.id)::text as row_id,
        p.display_name,
        p.department_label as department_name,
        p.company_label as company_name,
        p.position_label as job_title,
        (pm.employee_id is not null) as is_member,
        null::text as member_role,
        null::text as comment
      from public.planning_people p
      left join public.project_members pm
        on p_context_project_id is not null
       and pm.tenant_id = v_tenant_id
       and pm.project_id = p_context_project_id
       and pm.employee_id = p.employee_id
      where p.tenant_id = v_tenant_id
        and (p_people_filter = 'ALL' or p.is_active = true)
        and (
          v_mode = 'ALL'
          or p.employee_id in (select employee_id from matching_people)
        )
    ),

    project_row as (
      select jsonb_build_object('id', pr.id, 'code', pr.code, 'name', pr.name) as obj
      from public.projects pr
      where pr.tenant_id = v_tenant_id
        and pr.id = p_context_project_id
      limit 1
    )

    select jsonb_build_object(
      'project', (select obj from project_row),
      'people', (select coalesce(jsonb_agg(to_jsonb(people)), '[]'::jsonb) from people),
      'entries', (select coalesce(jsonb_agg(to_jsonb(filtered_entries)), '[]'::jsonb) from filtered_entries)
    )
  );
end;
$$;

COMMIT;
