-- Mandantenweite Aufgaben (To-dos) mit Zuweisung an Kollegen

CREATE TABLE IF NOT EXISTS public.tenant_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  description text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'done', 'cancelled')),
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high')),
  due_date date,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assignee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_tasks_tenant_status
  ON public.tenant_tasks (tenant_id, status, due_date NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_tenant_tasks_assignee_open
  ON public.tenant_tasks (tenant_id, assignee_user_id)
  WHERE status = 'open';

DROP TRIGGER IF EXISTS set_updated_at_tenant_tasks ON public.tenant_tasks;
CREATE TRIGGER set_updated_at_tenant_tasks
  BEFORE UPDATE ON public.tenant_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_tasks TO authenticated;

ALTER TABLE public.tenant_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_tasks_select ON public.tenant_tasks;
CREATE POLICY tenant_tasks_select ON public.tenant_tasks
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS tenant_tasks_insert ON public.tenant_tasks;
CREATE POLICY tenant_tasks_insert ON public.tenant_tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS tenant_tasks_update ON public.tenant_tasks;
CREATE POLICY tenant_tasks_update ON public.tenant_tasks
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (created_by = auth.uid() OR assignee_user_id = auth.uid())
  )
  WITH CHECK (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS tenant_tasks_delete ON public.tenant_tasks;
CREATE POLICY tenant_tasks_delete ON public.tenant_tasks
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
  );
