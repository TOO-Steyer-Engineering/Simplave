-- Datum der Anfrage (unabhängig vom Erfassungszeitpunkt created_at)
ALTER TABLE crm.leads
  ADD COLUMN IF NOT EXISTS inquiry_date date;

UPDATE crm.leads
SET inquiry_date = (created_at AT TIME ZONE 'UTC')::date
WHERE inquiry_date IS NULL;

ALTER TABLE crm.leads
  ALTER COLUMN inquiry_date SET DEFAULT (CURRENT_DATE);

COMMENT ON COLUMN crm.leads.inquiry_date IS 'Datum der ursprünglichen Anfrage (nicht identisch mit created_at).';
