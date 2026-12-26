-- FPWP1: Operativer Zahlungs-Schreibpfad — RLS an finance.write angleichen; Rechnung overdue → paid/void wie bei sent.

DROP POLICY IF EXISTS finance_payments_write ON public.finance_payments;
CREATE POLICY finance_payments_write ON public.finance_payments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

CREATE OR REPLACE FUNCTION public.finance_set_invoice_status(p_invoice_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
BEGIN
  IF NOT (public.has_permission('finance.write') OR public.has_permission('finance.manage')) THEN
    RAISE EXCEPTION 'Permission denied: finance.write or finance.manage required';
  END IF;

  SELECT id, tenant_id, status, issue_date, due_date, total_cents
  INTO v_row
  FROM public.finance_invoices
  WHERE id = p_invoice_id;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;
  IF v_row.tenant_id != public.current_tenant_id() THEN
    RAISE EXCEPTION 'Tenant scope violation';
  END IF;

  IF v_row.status IN ('paid', 'void') THEN
    RAISE EXCEPTION 'Cannot change status from %', v_row.status;
  END IF;

  p_status := lower(trim(p_status));
  IF p_status NOT IN ('draft','sent','paid','void','overdue') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  IF v_row.status = 'draft' AND p_status = 'sent' THEN
    IF COALESCE(v_row.total_cents, 0) < 0 THEN
      RAISE EXCEPTION 'Cannot send invoice with negative total';
    END IF;
    UPDATE public.finance_invoices
    SET status = 'sent', issue_date = COALESCE(issue_date, current_date)
    WHERE id = p_invoice_id;
    RETURN;
  END IF;

  IF v_row.status = 'draft' AND p_status = 'void' THEN
    UPDATE public.finance_invoices SET status = 'void' WHERE id = p_invoice_id;
    RETURN;
  END IF;

  IF v_row.status = 'sent' AND p_status = 'paid' THEN
    IF COALESCE(v_row.total_cents, 0) <= 0 THEN
      RAISE EXCEPTION 'Cannot mark as paid: total must be > 0';
    END IF;
    UPDATE public.finance_invoices
    SET status = 'paid',
        issue_date = COALESCE(issue_date, current_date),
        due_date = COALESCE(due_date, current_date)
    WHERE id = p_invoice_id;
    RETURN;
  END IF;

  IF v_row.status = 'sent' AND p_status = 'void' THEN
    UPDATE public.finance_invoices SET status = 'void' WHERE id = p_invoice_id;
    RETURN;
  END IF;

  IF v_row.status = 'overdue' AND p_status = 'paid' THEN
    IF COALESCE(v_row.total_cents, 0) <= 0 THEN
      RAISE EXCEPTION 'Cannot mark as paid: total must be > 0';
    END IF;
    UPDATE public.finance_invoices
    SET status = 'paid',
        issue_date = COALESCE(issue_date, current_date),
        due_date = COALESCE(due_date, current_date)
    WHERE id = p_invoice_id;
    RETURN;
  END IF;

  IF v_row.status = 'overdue' AND p_status = 'void' THEN
    UPDATE public.finance_invoices SET status = 'void' WHERE id = p_invoice_id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Invalid transition from % to %', v_row.status, p_status;
END;
$$;
