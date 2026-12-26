-- =====================================================
-- Company Primary Legal Entity Enforcement + HQ Consistency
-- Ensures exactly one primary legal entity per tenant
-- Auto-attaches HQ location to primary entity when applicable
-- =====================================================

-- 1) Unique index: at most one primary per tenant
DROP INDEX IF EXISTS company_legal_entities_primary_uq;

CREATE UNIQUE INDEX IF NOT EXISTS hr_core_legal_entities_one_primary_per_tenant
  ON public.hr_core_legal_entities(tenant_id) WHERE is_primary IS TRUE;

-- 2) Trigger function: enforce single primary
CREATE OR REPLACE FUNCTION public.hr_core_legal_entities_enforce_single_primary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- On INSERT: if tenant has no legal entities yet -> set NEW.is_primary = true when NEW.is_primary is null/false
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_primary IS NOT TRUE AND NOT EXISTS (
      SELECT 1 FROM public.hr_core_legal_entities WHERE tenant_id = NEW.tenant_id
    ) THEN
      NEW.is_primary := true;
    END IF;
  END IF;

  -- On INSERT/UPDATE: if NEW.is_primary = true then set all other tenant entities is_primary = false
  IF NEW.is_primary IS TRUE THEN
    UPDATE public.hr_core_legal_entities
    SET is_primary = false
    WHERE tenant_id = NEW.tenant_id
      AND id IS DISTINCT FROM COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hr_core_legal_entities_enforce_single_primary ON public.hr_core_legal_entities;

CREATE TRIGGER trg_hr_core_legal_entities_enforce_single_primary
  BEFORE INSERT OR UPDATE ON public.hr_core_legal_entities
  FOR EACH ROW
  EXECUTE FUNCTION public.hr_core_legal_entities_enforce_single_primary();

-- 3) Helper: get primary legal entity id for current tenant
CREATE OR REPLACE FUNCTION public.company_primary_legal_entity_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.hr_core_legal_entities
  WHERE tenant_id = public.current_tenant_id() AND is_primary IS TRUE
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.company_primary_legal_entity_id() TO authenticated;

-- 4) Trigger: auto-attach HQ location to primary entity when legal_entity_id is null
CREATE OR REPLACE FUNCTION public.locations_auto_attach_hq_to_primary_entity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_primary_id uuid;
BEGIN
  IF COALESCE(NEW.type, '') = 'hq' AND NEW.legal_entity_id IS NULL THEN
    v_primary_id := public.company_primary_legal_entity_id();
    IF v_primary_id IS NOT NULL THEN
      NEW.legal_entity_id := v_primary_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_locations_auto_attach_hq_to_primary_entity ON public.locations;

CREATE TRIGGER trg_locations_auto_attach_hq_to_primary_entity
  BEFORE INSERT OR UPDATE ON public.locations
  FOR EACH ROW
  WHEN (COALESCE(NEW.type, '') = 'hq')
  EXECUTE FUNCTION public.locations_auto_attach_hq_to_primary_entity();
