-- Aufgabenstatus um Zwischenzustände erweitern (Rückfrage, Warten, Zurückgestellt)

ALTER TABLE public.tenant_tasks
  DROP CONSTRAINT IF EXISTS tenant_tasks_status_check;

ALTER TABLE public.tenant_tasks
  ADD CONSTRAINT tenant_tasks_status_check
  CHECK (status IN ('open', 'in_progress', 'question', 'waiting', 'deferred', 'done', 'cancelled'));

-- Partial-Index mitziehen: deckte bisher nur status = 'open' ab und würde die
-- neuen aktiven Status nicht mehr bedienen.
DROP INDEX IF EXISTS public.idx_tenant_tasks_assignee_open;

CREATE INDEX IF NOT EXISTS idx_tenant_tasks_assignee_active
  ON public.tenant_tasks (tenant_id, assignee_user_id)
  WHERE status NOT IN ('done', 'cancelled');
