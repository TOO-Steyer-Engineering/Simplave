-- Bautagebuch: mehrere zeitgestempelte Eintraege pro Tag + Termin-Verknuepfung

ALTER TABLE public.project_site_log_entries
  DROP CONSTRAINT IF EXISTS project_site_log_entries_tenant_id_project_id_log_date_key;

ALTER TABLE public.project_site_log_entries
  ADD COLUMN IF NOT EXISTS occurred_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'event',
  ADD COLUMN IF NOT EXISTS trade text,
  ADD COLUMN IF NOT EXISTS appointment_event_id uuid;

UPDATE public.project_site_log_entries
   SET occurred_at = COALESCE(created_at, now())
 WHERE occurred_at IS NULL;

ALTER TABLE public.project_site_log_entries
  DROP CONSTRAINT IF EXISTS project_site_log_entries_category_check;

ALTER TABLE public.project_site_log_entries
  ADD CONSTRAINT project_site_log_entries_category_check
  CHECK (category IN ('event', 'obstruction', 'important', 'photo_note', 'weather', 'meeting'));

CREATE INDEX IF NOT EXISTS idx_site_log_entries_occurred
  ON public.project_site_log_entries(project_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_site_log_entries_appointment
  ON public.project_site_log_entries(appointment_event_id)
  WHERE appointment_event_id IS NOT NULL;
