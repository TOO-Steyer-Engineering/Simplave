-- E-Invoice-EU: Third-party notices + EN16931 fields on canonical sales invoices.
-- Format default at generation time: XRECHNUNG-UBL.

ALTER TABLE public.finance_customers
  ADD COLUMN IF NOT EXISTS vat_id text,
  ADD COLUMN IF NOT EXISTS buyer_reference text,
  ADD COLUMN IF NOT EXISTS electronic_address text,
  ADD COLUMN IF NOT EXISTS electronic_address_scheme text;

COMMENT ON COLUMN public.finance_customers.vat_id IS 'Buyer VAT identifier (EN16931 BT-48).';
COMMENT ON COLUMN public.finance_customers.buyer_reference IS 'Default EN16931 BT-10 Leitweg-ID / buyer reference copied onto invoices when empty.';
COMMENT ON COLUMN public.finance_customers.electronic_address IS 'Buyer electronic address (EN16931 BT-49).';
COMMENT ON COLUMN public.finance_customers.electronic_address_scheme IS 'EAS scheme for electronic_address (e.g. EM).';

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS buyer_reference text,
  ADD COLUMN IF NOT EXISTS e_invoice_format text,
  ADD COLUMN IF NOT EXISTS e_invoice_storage_path text,
  ADD COLUMN IF NOT EXISTS e_invoice_generated_at timestamptz,
  ADD COLUMN IF NOT EXISTS e_invoice_error text;

COMMENT ON COLUMN public.finance_invoices.buyer_reference IS 'EN16931 BT-10 Leitweg-ID / Buyer reference.';
COMMENT ON COLUMN public.finance_invoices.e_invoice_format IS 'Generated e-invoice format, e.g. XRECHNUNG-UBL.';
COMMENT ON COLUMN public.finance_invoices.e_invoice_storage_path IS 'finance-documents storage path of the generated XML.';
COMMENT ON COLUMN public.finance_invoices.e_invoice_generated_at IS 'When the last e-invoice generate attempt finished.';
COMMENT ON COLUMN public.finance_invoices.e_invoice_error IS 'Last e-invoice generate error; null on success.';

ALTER TABLE public.finance_invoice_items
  ADD COLUMN IF NOT EXISTS unit_code text NOT NULL DEFAULT 'C62',
  ADD COLUMN IF NOT EXISTS tax_category_code text;

COMMENT ON COLUMN public.finance_invoice_items.unit_code IS 'UNECE Rec 20 unit code (EN16931 BT-130). Default C62 = one.';
COMMENT ON COLUMN public.finance_invoice_items.tax_category_code IS 'EN16931 VAT category (BT-151). NULL = derive from tax_rate_bps (S or Z).';

INSERT INTO legal.third_party_notices (
  package_name, package_version, license_name, source_url, source_type, notice_text, sort_order
)
SELECT t.package_name, t.package_version, t.license_name, t.source_url, t.source_type, t.notice_text, t.sort_order
FROM (VALUES
  ('@e-invoice-eu/core', '3.3.0', 'WTFPL', 'https://github.com/gflohr/e-invoice-eu', 'npm',
   'EN16931-E-Rechnungsgenerator (XRechnung, UBL, CII, Factur-X/ZUGFeRD). Serverseitig eingebunden; WTFPL erlaubt kommerzielle Nutzung ohne Copyleft.', 310),
  ('@cantoo/pdf-lib', '2.9.1', 'MIT', 'https://github.com/cantoo-scribe/pdf-lib', 'npm',
   'PDF-Verarbeitung für Factur-X/ZUGFeRD (Abhängigkeit von @e-invoice-eu/core).', 311),
  ('xmlbuilder2', '4.0.3', 'MIT', 'https://github.com/oozcitak/xmlbuilder2', 'npm',
   'XML-Erzeugung für UBL/CII (Abhängigkeit von @e-invoice-eu/core).', 312),
  ('ajv', '8.20.0', 'MIT', 'https://github.com/ajv-validator/ajv', 'npm',
   'JSON-Schema-Validierung des internen E-Rechnungsformats (Abhängigkeit von @e-invoice-eu/core).', 313),
  ('jsonpath-plus', '10.4.0', 'MIT', 'https://github.com/JSONPath-Plus/JSONPath', 'npm',
   'JSONPath-Auswertung in @e-invoice-eu/core.', 314),
  ('tmp-promise', '3.0.3', 'MIT', 'https://github.com/benjamingr/tmp-promise', 'npm',
   'Temporäre Dateien bei der E-Rechnungserzeugung (Abhängigkeit von @e-invoice-eu/core).', 315),
  ('@e965/xlsx', '0.20.3', 'Apache-2.0', 'https://github.com/e965/sheetjs-npm-publisher', 'npm',
   'SheetJS Community Edition; Spreadsheet-Mapping in @e-invoice-eu/core (EasyERP nutzt JSON, nicht Spreadsheets).', 316),
  ('@esgettext/runtime', '1.3.10', 'WTFPL', 'https://github.com/gflohr/esgettext', 'npm',
   'gettext-Runtime für @e-invoice-eu/core (WTFPL, kein Copyleft).', 317)
) AS t(package_name, package_version, license_name, source_url, source_type, notice_text, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM legal.third_party_notices x WHERE x.package_name = t.package_name
);
