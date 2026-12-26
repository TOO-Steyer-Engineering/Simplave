-- Repair: 20260627120000 was duplicated (crm_leads_inquiry_date + company_branding_show_scrollbars).
-- Only one file ran; inquiry_date on crm.leads was never added.

ALTER TABLE crm.leads
  ADD COLUMN IF NOT EXISTS inquiry_date date;

UPDATE crm.leads
SET inquiry_date = (created_at AT TIME ZONE 'UTC')::date
WHERE inquiry_date IS NULL;

ALTER TABLE crm.leads
  ALTER COLUMN inquiry_date SET DEFAULT (CURRENT_DATE);

COMMENT ON COLUMN crm.leads.inquiry_date IS 'Datum der ursprünglichen Anfrage (nicht identisch mit created_at).';
