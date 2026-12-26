-- Plandaten bekommen dieselbe Reihenfolge-Prüfung wie die Ist-Daten
-- (projects_actual_dates_order_chk, Migration 20260626310000). Nötig, seit
-- Plantermine in der Portfolio-Timeline per Drag geändert werden können.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'projects_plan_dates_order_chk'
  ) THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_plan_dates_order_chk
      CHECK (
        start_date IS NULL
        OR end_date IS NULL
        OR end_date >= start_date
      );
  END IF;
END $$;
