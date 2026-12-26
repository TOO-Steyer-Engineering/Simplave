# Finance Payments & Invoice Canonization – Abschlusszusammenfassung

**Version:** 2026-03-23  
**Quelle:** `finance_payments_invoice_canonization_cursor.json` (1:1 umgesetzt)

---

## Was wurde konkret umgesetzt?

### Phase 1: Payments-Liste
- Neue Payments-Listenseite unter `/dashboard/finance/payments`
- Tabellarische Darstellung mit echten Daten aus `public.finance_payments`
- Filter: Status, Zeitraum (date_from, date_to), Suche (Referenz)
- Spalten: Zahlungsdatum, Betrag, Status, Gegenpartei (Kunde), Rechnungsreferenz, Referenz
- Export-Integration: CSV und Excel (bestehende Routen verlinkt)
- Empty State mit i18n-Microcopy
- Keine Placeholder, keine Mock-Daten

### Phase 2: Invoice-Kanonisierung
- Dokumentation der kanonischen Entscheidung in `docs/finance/INVOICE_CANONIZATION.md`
- **Kanonisch:** `public.finance_invoices`
- Zentrale Pfade (Liste, Detail, Registry, Actions, PDF, Mailto) nutzen bereits finance_invoices
- Klare Abgrenzung zu `finance.invoices` (nur finance-core-invoices)

### Phase 3: Vorbereitung Finance-Overview
- `docs/finance/FINANCE_OVERVIEW_PREP.md`: Sichere und unsichere KPI-Kandidaten, Aggregationsquellen, offene Punkte

---

## Route für Payments

| Route | Beschreibung |
|-------|--------------|
| `/dashboard/finance/payments` | Payments-Liste (neu) |
| `/dashboard/finance/payments/export.csv` | CSV-Export (bestehend) |
| `/dashboard/finance/payments/export-excel.csv` | Excel-Export (bestehend) |

---

## Datenquelle für Payments

`public.finance_payments` mit Join zu `public.finance_invoices` und `public.finance_customers` für Gegenpartei und Rechnungsreferenz.

**Felder:** id, amount, currency_code, status (pending/succeeded/failed/refunded), paid_at, created_at, reference, invoice_id → finance_invoices(id, invoice_number, finance_customers(name))

---

## Kanonische Invoice-Entscheidung

**`public.finance_invoices`** ist fachlich und technisch kanonisch.

Siehe `docs/finance/INVOICE_CANONIZATION.md` für Details.

---

## Geänderte Dateien

| Datei | Änderung |
|-------|----------|
| `src/lib/routes.ts` | payments-Route hinzugefügt |
| `src/app/(main)/dashboard/finance/payments/page.tsx` | **Neu** – Payments-Liste |
| `src/app/(main)/dashboard/finance/FinanceSectionTree.tsx` | payments in salesPaths und Sales-Navigation |
| `src/app/(main)/layout.tsx` | payments in pathPrefix Sales |
| `src/i18n/messages/de.ts` | financePayments, nav.payments |
| `src/i18n/messages/en.ts` | financePayments, nav.payments |
| `src/i18n/messages/es.ts` | financePayments, nav.payments |
| `src/i18n/messages/fr.ts` | financePayments, nav.payments |
| `src/i18n/messages/it.ts` | financePayments, nav.payments |
| `src/i18n/messages/nl.ts` | financePayments, nav.payments |
| `src/i18n/messages/pl.ts` | financePayments, nav.payments |
| `src/i18n/messages/ru.ts` | financePayments, nav.payments |
| `docs/finance/INVOICE_CANONIZATION.md` | **Neu** – Kanonisierungsdokument |
| `docs/finance/FINANCE_OVERVIEW_PREP.md` | **Neu** – KPI-Vorbereitung |
| `docs/finance/FINANCE_PAYMENTS_INVOICE_CANONIZATION_SUMMARY.md` | **Neu** – Diese Zusammenfassung |

---

## Bewusst für später offen

1. **finance-core-invoices** – Keine Konsolidierung auf public.finance_invoices in diesem Block
2. **Payments-Detailseite** – Nur Liste; Detail-Link führt zur zugehörigen Rechnung
3. **Offene-Posten-Definition** – Noch nicht implementiert
4. **Finance-Hauptseite mit KPI-Dashboard** – Explizit nicht Teil dieses Blocks

---

## Risiken / Restpunkte für den nächsten Finance-Overview-Block

- Typfehler in bestehenden Testdateien (company-bank-*, vendor-payment-run-*, document-operations-*) – nicht durch diesen Block verursacht
- Projekt-Finance-Kostenbasis für Projekt-KPIs noch ungeklärt
- Cashflow-Definition für spätere KPI-Karten festlegen
