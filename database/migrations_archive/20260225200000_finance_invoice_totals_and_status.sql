-- A-01: Finance invoice totals + status RPCs
-- Totals: line_subtotal_cents = round(quantity * unit_price_cents), line_tax_cents = round(line_subtotal * tax_rate_bps/10000), line_total = line_subtotal + line_tax

-- Add cent columns to finance_invoice_items
ALTER TABLE public.finance_invoice_items
  ADD COLUMN IF NOT EXISTS unit_price_cents bigint,
  ADD COLUMN IF NOT EXISTS tax_rate_bps int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS line_subtotal_cents bigint,
  ADD COLUMN IF NOT EXISTS line_tax_cents bigint,
  ADD COLUMN IF NOT EXISTS line_total_cents bigint;

-- Add cent columns to finance_invoices
ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS subtotal_cents bigint DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_cents bigint DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_cents bigint DEFAULT 0;

-- Backfill unit_price_cents from unit_price where null
UPDATE public.finance_invoice_items
SET unit_price_cents = round((COALESCE(unit_price, 0) * 100)::numeric)::bigint
WHERE unit_price_cents IS NULL;

-- finance_recompute_invoice_totals
CREATE OR REPLACE FUNCTION public.finance_recompute_invoice_totals(p_invoice_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_subtotal bigint := 0;
  v_tax bigint := 0;
  v_total bigint := 0;
  v_item record;
  v_line_sub bigint;
  v_line_tax bigint;
  v_line_total bigint;
  v_upc bigint;
BEGIN
  IF NOT (public.has_permission('finance.write') OR public.has_permission('finance.manage')) THEN
    RAISE EXCEPTION 'Permission denied: finance.write or finance.manage required';
  END IF;

  SELECT tenant_id INTO v_tenant_id FROM public.finance_invoices WHERE id = p_invoice_id;
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;
  IF v_tenant_id != public.current_tenant_id() THEN
    RAISE EXCEPTION 'Tenant scope violation';
  END IF;

  FOR v_item IN
    SELECT id, quantity, unit_price, unit_price_cents, tax_rate_bps
    FROM public.finance_invoice_items
    WHERE invoice_id = p_invoice_id
  LOOP
    v_upc := COALESCE(v_item.unit_price_cents, round((COALESCE(v_item.unit_price, 0) * 100)::numeric)::bigint);
    v_line_sub := round((COALESCE(v_item.quantity, 0) * v_upc)::numeric)::bigint;
    v_line_tax := round((v_line_sub * COALESCE(v_item.tax_rate_bps, 0) / 10000.0)::numeric)::bigint;
    v_line_total := v_line_sub + v_line_tax;

    UPDATE public.finance_invoice_items
    SET line_subtotal_cents = v_line_sub, line_tax_cents = v_line_tax, line_total_cents = v_line_total
    WHERE id = v_item.id;

    v_subtotal := v_subtotal + v_line_sub;
    v_tax := v_tax + v_line_tax;
    v_total := v_total + v_line_total;
  END LOOP;

  UPDATE public.finance_invoices
  SET subtotal_cents = v_subtotal, tax_cents = v_tax, total_cents = v_subtotal + v_tax,
      subtotal = (v_subtotal / 100.0), tax_amount = (v_tax / 100.0), total = ((v_subtotal + v_tax) / 100.0)
  WHERE id = p_invoice_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.finance_recompute_invoice_totals(uuid) TO authenticated;

-- finance_set_invoice_status
CREATE OR REPLACE FUNCTION public.finance_set_invoice_status(p_invoice_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_tenant_id uuid;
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

  RAISE EXCEPTION 'Invalid transition from % to %', v_row.status, p_status;
END;
$$;

GRANT EXECUTE ON FUNCTION public.finance_set_invoice_status(uuid, text) TO authenticated;
