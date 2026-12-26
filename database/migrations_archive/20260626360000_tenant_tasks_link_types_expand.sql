-- Erweiterte Bezug-Typen: freie Themen, Reminder, Finance/HR-Entitäten

ALTER TABLE public.tenant_tasks
  DROP CONSTRAINT IF EXISTS tenant_tasks_linked_entity_type_check;

ALTER TABLE public.tenant_tasks
  ADD CONSTRAINT tenant_tasks_linked_entity_type_check
  CHECK (
    linked_entity_type IS NULL
    OR linked_entity_type IN (
      'general',
      'reminder',
      'operations',
      'it',
      'compliance',
      'project',
      'finance_customer',
      'finance_offer',
      'finance_order',
      'finance_invoice',
      'finance_vendor',
      'hr_employee'
    )
  );
