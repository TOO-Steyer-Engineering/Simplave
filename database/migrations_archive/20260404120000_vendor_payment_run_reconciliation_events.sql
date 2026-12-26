-- VPBR-01: Reconciliation events for vendor payment runs.
-- Bank feedback, manual confirmations, structured and tenant-secure.

CREATE TABLE IF NOT EXISTS public.vendor_payment_run_reconciliation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.vendor_payment_runs(id) ON DELETE CASCADE,
  run_item_id uuid NULL REFERENCES public.vendor_payment_run_items(id) ON DELETE CASCADE,
  export_artifact_id uuid NULL REFERENCES public.vendor_payment_run_exports(id) ON DELETE SET NULL,
  source_type text NOT NULL CHECK (source_type IN ('manual', 'bank_file_import', 'internal_correction')),
  event_type text NOT NULL CHECK (event_type IN (
    'submitted_confirmation',
    'booking_confirmed',
    'booking_failed',
    'booking_rejected',
    'booking_returned',
    'reconciliation_note'
  )),
  external_reference text NULL,
  bank_reference text NULL,
  value_date date NULL,
  booking_date date NULL,
  amount numeric NULL,
  currency_code text NULL,
  raw_payload jsonb NULL,
  note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_vpr_reconciliation_events_tenant_run
  ON public.vendor_payment_run_reconciliation_events(tenant_id, run_id);

CREATE INDEX IF NOT EXISTS idx_vpr_reconciliation_events_tenant_item
  ON public.vendor_payment_run_reconciliation_events(tenant_id, run_item_id)
  WHERE run_item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vpr_reconciliation_events_tenant_event_type
  ON public.vendor_payment_run_reconciliation_events(tenant_id, event_type);

CREATE INDEX IF NOT EXISTS idx_vpr_reconciliation_events_created_at
  ON public.vendor_payment_run_reconciliation_events(created_at);

-- Tenant-check: run_id must belong to same tenant
CREATE OR REPLACE FUNCTION public.vendor_payment_run_reconciliation_events_enforce_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  run_tenant uuid;
BEGIN
  SELECT tenant_id INTO run_tenant FROM public.vendor_payment_runs WHERE id = NEW.run_id;
  IF run_tenant IS NULL THEN
    RAISE EXCEPTION 'run_id not found';
  END IF;
  IF NEW.tenant_id != run_tenant THEN
    RAISE EXCEPTION 'tenant_id must match run tenant';
  END IF;
  IF NEW.run_item_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.vendor_payment_run_items
      WHERE id = NEW.run_item_id AND run_id = NEW.run_id AND tenant_id = NEW.tenant_id
    ) THEN
      RAISE EXCEPTION 'run_item_id must belong to the specified run';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vpr_reconciliation_events_tenant ON public.vendor_payment_run_reconciliation_events;
CREATE TRIGGER trg_vpr_reconciliation_events_tenant
  BEFORE INSERT OR UPDATE ON public.vendor_payment_run_reconciliation_events
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_run_reconciliation_events_enforce_tenant();

ALTER TABLE public.vendor_payment_run_reconciliation_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_payment_run_reconciliation_events_tenant ON public.vendor_payment_run_reconciliation_events;
CREATE POLICY vendor_payment_run_reconciliation_events_tenant ON public.vendor_payment_run_reconciliation_events
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

GRANT SELECT, INSERT ON public.vendor_payment_run_reconciliation_events TO authenticated;
