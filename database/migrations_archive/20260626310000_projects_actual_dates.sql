-- Tatsächlicher Projektzeitraum (Plan bleibt start_date / end_date)

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS actual_start_date date,
  ADD COLUMN IF NOT EXISTS actual_end_date date;

COMMENT ON COLUMN public.projects.start_date IS 'Geplanter Projektstart (Planstart).';
COMMENT ON COLUMN public.projects.end_date IS 'Geplantes Projektende (Planende).';
COMMENT ON COLUMN public.projects.actual_start_date IS 'Tatsächlicher Projektstart.';
COMMENT ON COLUMN public.projects.actual_end_date IS 'Tatsächliches Projektende.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'projects_actual_dates_order_chk'
  ) THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_actual_dates_order_chk
      CHECK (
        actual_start_date IS NULL
        OR actual_end_date IS NULL
        OR actual_end_date >= actual_start_date
      );
  END IF;
END $$;
