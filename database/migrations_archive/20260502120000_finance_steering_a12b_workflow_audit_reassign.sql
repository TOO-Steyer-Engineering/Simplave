-- A12b — Allow explicit 'reassign' workflow audit action (distinct from initial 'assign').

BEGIN;

ALTER TABLE public.finance_steering_workflow_audit
  DROP CONSTRAINT IF EXISTS finance_steering_workflow_audit_action_check;

ALTER TABLE public.finance_steering_workflow_audit
  ADD CONSTRAINT finance_steering_workflow_audit_action_check
  CHECK (
    action IN (
      'create',
      'acknowledge',
      'assign',
      'reassign',
      'unassign',
      'complete',
      'dismiss'
    )
  );

COMMENT ON CONSTRAINT finance_steering_workflow_audit_action_check ON public.finance_steering_workflow_audit IS
  'A12b: reassign logged when assignee changes from a prior assignee.';

COMMIT;
