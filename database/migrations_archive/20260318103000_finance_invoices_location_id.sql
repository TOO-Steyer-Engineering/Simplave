-- FDLA-02: public.finance_invoices — optionaler Standortbezug (public.locations), tenant-sicher
-- Keine Backfill-Heuristik: location_id bleibt NULL, bis explizit gesetzt.

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS location_id uuid NULL;

-- FK auf Standort (Tenant-Konsistenz zusätzlich per Trigger)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'finance_invoices_location_id_fkey'
      AND table_schema = 'public' AND table_name = 'finance_invoices'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'finance_invoices' AND column_name = 'location_id'
  ) THEN
    ALTER TABLE public.finance_invoices
      ADD CONSTRAINT finance_invoices_location_id_fkey
      FOREIGN KEY (location_id) REFERENCES public.locations(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.finance_invoices_enforce_location_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_loc_tenant uuid;
BEGIN
  IF NEW.location_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT l.tenant_id INTO v_loc_tenant
  FROM public.locations l
  WHERE l.id = NEW.location_id;
  IF v_loc_tenant IS NULL OR v_loc_tenant IS DISTINCT FROM NEW.tenant_id THEN
    RAISE EXCEPTION 'finance_invoices: location_id tenant mismatch or unknown location';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_finance_invoices_enforce_location_tenant ON public.finance_invoices;
CREATE TRIGGER trg_finance_invoices_enforce_location_tenant
  BEFORE INSERT OR UPDATE OF location_id, tenant_id ON public.finance_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_invoices_enforce_location_tenant();

CREATE INDEX IF NOT EXISTS idx_finance_invoices_tenant_location
  ON public.finance_invoices(tenant_id, location_id)
  WHERE location_id IS NOT NULL;

COMMENT ON COLUMN public.finance_invoices.location_id IS
  'Optional: public.locations.id für standortbezogene Company-Bankauflösung (FDLA); NULL = Fallback legal_entity/company.';
