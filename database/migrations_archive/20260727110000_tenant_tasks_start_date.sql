-- Beginn einer Aufgabe — Voraussetzung für die Zeitschienen-Ansicht (Balken statt Punkt)

ALTER TABLE public.tenant_tasks
  ADD COLUMN IF NOT EXISTS start_date date;

COMMENT ON COLUMN public.tenant_tasks.start_date IS
  'Geplanter Beginn. Ohne Wert faellt die Zeitschiene auf einen Ein-Tages-Balken am Faelligkeitsdatum zurueck.';

-- Beginn nach Faelligkeit waere ein negativer Balken.
ALTER TABLE public.tenant_tasks
  DROP CONSTRAINT IF EXISTS tenant_tasks_start_before_due_check;

ALTER TABLE public.tenant_tasks
  ADD CONSTRAINT tenant_tasks_start_before_due_check
  CHECK (start_date IS NULL OR due_date IS NULL OR start_date <= due_date);
