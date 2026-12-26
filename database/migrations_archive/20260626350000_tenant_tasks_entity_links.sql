-- Systemweite Zuordnung von Aufgaben an Projekt / Finance-Belege

ALTER TABLE public.tenant_tasks
  ADD COLUMN IF NOT EXISTS linked_entity_type text,
  ADD COLUMN IF NOT EXISTS linked_entity_id uuid,
  ADD COLUMN IF NOT EXISTS linked_entity_label text;

ALTER TABLE public.tenant_tasks
  DROP CONSTRAINT IF EXISTS tenant_tasks_linked_entity_type_check;

ALTER TABLE public.tenant_tasks
  ADD CONSTRAINT tenant_tasks_linked_entity_type_check
  CHECK (
    linked_entity_type IS NULL
    OR linked_entity_type IN (
      'project',
      'finance_customer',
      'finance_offer',
      'finance_order'
    )
  );

CREATE INDEX IF NOT EXISTS idx_tenant_tasks_linked_entity
  ON public.tenant_tasks (tenant_id, linked_entity_type, linked_entity_id)
  WHERE linked_entity_id IS NOT NULL;
