-- Reconcile contradictory invoice status constraints.
--
-- Two finance tracks were merged over time and left two CHECK constraints on
-- public.finance_invoices.status that must BOTH hold:
--   - finance_invoices_status_check : draft, sent, paid, void, overdue   (canonical)
--   - finance_invoices_status_chk   : draft, issued, paid, void          (stale issue-flow)
--
-- Their intersection only allows draft/paid/void, so no invoice can ever become
-- 'sent' (the status the open-items and dunning features read) nor 'issued'.
-- The canonical model used across the app (open-items-service, finance_set_invoice_status,
-- dunning) is sent/overdue, so we drop the stale 'issued' constraint.

begin;

alter table public.finance_invoices
  drop constraint if exists finance_invoices_status_chk;

commit;
