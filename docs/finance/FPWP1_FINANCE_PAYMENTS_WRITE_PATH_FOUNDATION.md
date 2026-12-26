# FPWP1 — Finance Payments Write Path Foundation

## Audit (Pflichtpunkte)

### Kanonische Quelle

- **`public.finance_payments`** — `invoice_id`, `amount`, `currency_code`, `status` (`pending` | `succeeded` | `failed` | `refunded`), `paid_at`, `reference`, `tenant_id`.

### Gewählter Anker (Write-Pfad)

- **`/dashboard/finance/invoices/[invoiceId]`** (kanonische Rechnungsdetailseite) — Abschnitt **Zahlungen**: Historie + Formular „Zahlung erfassen“.
- Keine neue Finance-Route; keine Projects-Änderung.

### Bestehende vs. neue Logik

- **Neu:** Server-Action `recordInvoicePayment` (Insert mit `status = succeeded`), Validierung gegen Rechnungsbetrag und bereits geleistete Zahlungen.
- **Bestehend:** Open-Items / Teilzahlungen nutzen bereits `finance_payments` mit `status = succeeded` (siehe `open-items-service.ts`).
- **Bestehend:** `finance_set_invoice_status(..., 'paid')` — wird **nach vollständiger Zahlung** (Summe succeeded ≥ `total_cents`) aufgerufen, inkl. neuer Übergänge **`overdue` → `paid`** (Migration).

### RLS / Berechtigung

- Migration **`20260411150000_fpwp1_finance_payments_write_path.sql`:** `finance_payments_write` nutzt **`finance_core_can_write()`** (wie Ausgangsrechnungszeilen), nicht nur `manage`.
- Server: `requireFinanceWrite` (`finance.write` | `finance.manage`).

### Offener Betrag / Read-after-write

- Offener Betrag = `total_cents − Σ(succeeded payments in cents)` (analog Open Items).
- Bei voller Ausgleichung: Rechnungsstatus **`paid`** per RPC.

### Bewusst nicht umgesetzt

- Bank-Abgleich, Bulk-Import, Payroll, Mehrfach-Zuordnung, Analytics.

## Definition of Done

- Operative Erfassung in Finance, persistiert in `finance_payments`, sichtbar auf der Rechnungsdetailseite, Lint/Build grün.
