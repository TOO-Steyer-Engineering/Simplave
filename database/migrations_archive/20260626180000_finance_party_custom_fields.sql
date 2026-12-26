-- Benutzerdefinierte Zusatzfelder pro Kunde/Lieferant (Label + Wert, z. B. Business-ID)
-- Struktur: [{ "id": "uuid", "label": "Business ID", "value": "…" }]

ALTER TABLE finance.customers
  ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE finance.vendors
  ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN finance.customers.custom_fields IS
  'Zusatzfelder [{id,label,value}] — Rechnungsvorlagen: {{customer.custom.<slug>}}';

COMMENT ON COLUMN finance.vendors.custom_fields IS
  'Zusatzfelder [{id,label,value}] — Rechnungsvorlagen: {{vendor.custom.<slug>}}';
