-- Bautagebuch-Uebersicht: Kennzahlen und Pflege-Ampel pro Projekt

CREATE OR REPLACE FUNCTION public.site_log_project_overview(p_tenant_id uuid)
RETURNS TABLE (
  project_id uuid,
  project_code text,
  project_name text,
  is_active boolean,
  last_occurred_at timestamptz,
  entries_last_30_days int,
  phase_done_count int,
  phase_total_count int,
  has_plan boolean,
  quality_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH entry_stats AS (
    SELECT
      e.project_id,
      MAX(e.occurred_at) AS last_occurred_at,
      COUNT(*) FILTER (
        WHERE e.occurred_at >= (now() - interval '30 days')
      )::int AS entries_last_30_days
    FROM public.project_site_log_entries e
    WHERE e.tenant_id = p_tenant_id
    GROUP BY e.project_id
  ),
  phase_stats AS (
    SELECT
      pl.project_id,
      COUNT(*) FILTER (WHERE tp.status = 'done')::int AS phase_done_count,
      COUNT(*)::int AS phase_total_count
    FROM public.project_trade_phases tp
    JOIN public.project_plan_sections s ON s.id = tp.section_id
    JOIN public.project_plans pl ON pl.id = s.plan_id
    WHERE tp.tenant_id = p_tenant_id
    GROUP BY pl.project_id
  ),
  plan_stats AS (
    SELECT pl.project_id, true AS has_plan
    FROM public.project_plans pl
    WHERE pl.tenant_id = p_tenant_id
    GROUP BY pl.project_id
  )
  SELECT
    p.id AS project_id,
    p.code AS project_code,
    p.name AS project_name,
    p.is_active,
    es.last_occurred_at,
    COALESCE(es.entries_last_30_days, 0) AS entries_last_30_days,
    COALESCE(ps.phase_done_count, 0) AS phase_done_count,
    COALESCE(ps.phase_total_count, 0) AS phase_total_count,
    COALESCE(pls.has_plan, false) AS has_plan,
    CASE
      WHEN es.last_occurred_at IS NULL THEN 'critical'
      WHEN es.last_occurred_at >= (now() - interval '3 days') THEN 'good'
      WHEN es.last_occurred_at >= (now() - interval '10 days') THEN 'warning'
      ELSE 'critical'
    END AS quality_status
  FROM public.projects p
  LEFT JOIN entry_stats es ON es.project_id = p.id
  LEFT JOIN phase_stats ps ON ps.project_id = p.id
  LEFT JOIN plan_stats pls ON pls.project_id = p.id
  WHERE p.tenant_id = p_tenant_id
  ORDER BY p.is_active DESC, p.name ASC;
$$;

GRANT EXECUTE ON FUNCTION public.site_log_project_overview(uuid) TO authenticated, service_role;
