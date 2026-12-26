-- D15: Template Legal Entity Profiles
-- Add legal_entity_specific scope and legal_entity_id to template_definitions

ALTER TYPE templates_core.template_scope ADD VALUE IF NOT EXISTS 'legal_entity_specific';

ALTER TABLE templates_core.template_definitions
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'template_definitions_legal_entity_id_fkey'
      AND table_schema = 'templates_core' AND table_name = 'template_definitions'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'templates_core' AND table_name = 'template_definitions' AND column_name = 'legal_entity_id'
  ) THEN
    ALTER TABLE templates_core.template_definitions
      ADD CONSTRAINT template_definitions_legal_entity_id_fkey
      FOREIGN KEY (legal_entity_id) REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tpl_def_legal_entity
  ON templates_core.template_definitions(tenant_id, legal_entity_id) WHERE legal_entity_id IS NOT NULL;
