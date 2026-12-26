-- Optional Betreff / Titel on sales documents (offer, order, invoice).
-- Visible on PDF when set; empty stays null so import stock is unchanged.

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS subject text;

ALTER TABLE finance.orders
  ADD COLUMN IF NOT EXISTS subject text;

ALTER TABLE finance.invoices
  ADD COLUMN IF NOT EXISTS subject text;

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS subject text;

COMMENT ON COLUMN finance.offers.subject IS
  'Betreff / Titel des Belegs (optional, sichtbar auf PDF wenn gesetzt)';
COMMENT ON COLUMN finance.orders.subject IS
  'Betreff / Titel des Belegs (optional, sichtbar auf PDF wenn gesetzt)';
COMMENT ON COLUMN finance.invoices.subject IS
  'Betreff / Titel des Belegs (optional, sichtbar auf PDF wenn gesetzt)';
COMMENT ON COLUMN public.finance_invoices.subject IS
  'Betreff / Titel des Belegs (optional, sichtbar auf PDF wenn gesetzt)';
