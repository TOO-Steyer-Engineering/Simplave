-- =====================================================
-- Company HQ Model Refactor: Extend Legal Entities & Locations (P2)
-- Extends public.hr_core_legal_entities and public.locations
-- =====================================================

-- 1) hr_core_legal_entities: add legal_form_code, legal_form_other, is_primary
ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS is_primary boolean NOT NULL DEFAULT false;

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS legal_form_code text NULL;

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS legal_form_other text NULL;

-- Ensure at most one primary per tenant
CREATE UNIQUE INDEX IF NOT EXISTS company_legal_entities_primary_uq
  ON public.hr_core_legal_entities(tenant_id) WHERE is_primary;

-- Constraint: either legal_form_code OR legal_form_other (or both null)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_legal_entities_legal_form_chk'
  ) THEN
    ALTER TABLE public.hr_core_legal_entities
      ADD CONSTRAINT company_legal_entities_legal_form_chk CHECK (
        (legal_form_code IS NOT NULL AND legal_form_other IS NULL) OR
        (legal_form_code IS NULL AND legal_form_other IS NOT NULL) OR
        (legal_form_code IS NULL AND legal_form_other IS NULL)
      );
  END IF;
END $$;

-- 2) locations: add location_type enum, legal_entity_id, street, house_no, postal_code
DO $$ BEGIN
  CREATE TYPE core.location_type AS ENUM ('hq','branch','warehouse','office','project_site','other');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS type text NULL DEFAULT 'branch';

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS street text NULL;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS house_no text NULL;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS postal_code text NULL;

-- Add FK for legal_entity_id if column exists and constraint not present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'locations_legal_entity_id_fkey'
      AND table_schema = 'public' AND table_name = 'locations'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'locations' AND column_name = 'legal_entity_id'
  ) THEN
    ALTER TABLE public.locations
      ADD CONSTRAINT locations_legal_entity_id_fkey
      FOREIGN KEY (legal_entity_id) REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Ensure postal_code exists (locations may have zip from older migrations)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'locations' AND column_name = 'postal_code'
  ) THEN
    ALTER TABLE public.locations ADD COLUMN postal_code text NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_locations_legal_entity ON public.locations(legal_entity_id);
