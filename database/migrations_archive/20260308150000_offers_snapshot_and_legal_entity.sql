-- D16: Add company_snapshot and legal_entity_id to finance.offers

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'offers_legal_entity_id_fkey'
      AND table_schema = 'finance' AND table_name = 'offers'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'finance' AND table_name = 'offers' AND column_name = 'legal_entity_id'
  ) THEN
    ALTER TABLE finance.offers
      ADD CONSTRAINT offers_legal_entity_id_fkey
      FOREIGN KEY (legal_entity_id) REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;
  END IF;
END $$;

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS company_snapshot jsonb NULL;

COMMENT ON COLUMN finance.offers.company_snapshot IS
  'Persisted company context snapshot at time of offer finalization (D16).';
