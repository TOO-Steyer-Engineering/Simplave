-- Website field for finance contact persons (customer, vendor, free)

ALTER TABLE finance.customer_contacts
  ADD COLUMN IF NOT EXISTS website text;

ALTER TABLE finance.vendor_contacts
  ADD COLUMN IF NOT EXISTS website text;

ALTER TABLE finance.free_contacts
  ADD COLUMN IF NOT EXISTS website text;
