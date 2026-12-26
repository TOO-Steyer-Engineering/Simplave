-- Optionale FK auf finance.vendors für konsistente Lieferantenfilter (nicht Teil des AP-Kanons).
-- Ausgabenbelege bleiben Aufwands-/Beleglogik; siehe docs/finance/AP_DOMAIN_RULES.md.

ALTER TABLE finance.expense_receipts
  ADD COLUMN IF NOT EXISTS vendor_id uuid REFERENCES finance.vendors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_expense_receipts_vendor ON finance.expense_receipts(tenant_id, vendor_id);

COMMENT ON COLUMN finance.expense_receipts.vendor_id IS 'Optional: Stammdaten-Lieferant. vendor_name bleibt für Freitext-Nachweise; AP-Kanon ist finance_accounts_payable.';
