-- D15: CHECK constraint for legal_entity_specific scope
-- Separate migration because new enum values cannot be used in same transaction

ALTER TABLE templates_core.template_definitions
  DROP CONSTRAINT IF EXISTS chk_legal_entity_requires_scope;

ALTER TABLE templates_core.template_definitions
  ADD CONSTRAINT chk_legal_entity_requires_scope CHECK (
    NOT (scope = 'legal_entity_specific' AND legal_entity_id IS NULL)
  );
