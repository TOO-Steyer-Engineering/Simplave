-- SLM-01: core.sites.location_id → public.locations (kanonisches Mapping, kein Backfill)
-- Tenant-Sicherheit: Trigger verhindert Cross-Tenant-Zuordnung.

ALTER TABLE core.sites
  ADD COLUMN IF NOT EXISTS location_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'core'
      AND table_name = 'sites'
      AND constraint_name = 'sites_location_id_fkey'
  ) THEN
    ALTER TABLE core.sites
      ADD CONSTRAINT sites_location_id_fkey
      FOREIGN KEY (location_id) REFERENCES public.locations(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_core_sites_location_id
  ON core.sites(location_id)
  WHERE location_id IS NOT NULL;

CREATE OR REPLACE FUNCTION core.sites_enforce_location_tenant()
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
    RAISE EXCEPTION 'core.sites: location_id tenant mismatch or unknown location';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_core_sites_enforce_location_tenant ON core.sites;
CREATE TRIGGER trg_core_sites_enforce_location_tenant
  BEFORE INSERT OR UPDATE OF location_id, tenant_id ON core.sites
  FOR EACH ROW
  EXECUTE FUNCTION core.sites_enforce_location_tenant();

COMMENT ON COLUMN core.sites.location_id IS
  'Optional: public.locations.id (gleicher Tenant). Für Offer→Snapshot Bank-/Standortkontext via finance.offers.site_id.';
