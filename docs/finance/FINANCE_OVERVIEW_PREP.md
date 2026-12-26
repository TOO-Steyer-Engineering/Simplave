# Finance Overview – Vorbereitung für KPI-Karten

**Version:** 2026-03-23  
**Quelle:** `finance_payments_invoice_canonization_cursor.json` (Phase 3)

---

## Sichere KPI-Kandidaten (aus Audit)

| Kennzahl | Datenquelle | Hinweis |
|----------|-------------|---------|
| Offene / überfällige Ausgangsrechnungen | public.finance_invoices | Kanonisch |
| Vendor Payment Run KPIs | vendor_payment_run_reporting | Bereits 20+ Karten vorhanden |
| Mahnungen (offen, Summen) | finance.dunning_notices | Belastbar |
| Angebotsstatus | finance.offers | Mit Kennzeichnung eingeschränkter Belastbarkeit |
| Zahlungseingänge (Anzahl, Summe) | public.finance_payments | Nach Payments-Liste-Implementierung |

---

## Unsichere Kandidaten (nicht verwenden)

| Kennzahl | Risiko |
|----------|--------|
| Cashflow-Trends | Unklare Definition, unvollständige Zahlungsdaten |
| Projekt-ROI | Fehlende Kostenbasis |
| Globale offene Posten ohne klare Definition | Inkonsistenz |
| Mahngebühren-Summe | Ohne verifizierte Gebührenlogik flächendeckend |

---

## Aggregationsquellen

| Bereich | Tabelle / Service | Hinweis |
|---------|------------------|---------|
| Rechnungen | public.finance_invoices | Kanonisch |
| Zahlungen | public.finance_payments | Kanonisch |
| Vendor Payment Runs | vendor_payment_run_reporting (Aggregat-Service) | Referenzmuster |
| Mahnungen | finance.dunning_notices | Schema finance |
| Angebote | finance.offers | Schema finance |

---

## Offene Punkte für späteren Finance-Overview-Block

1. **Offene-Posten-Definition** – Was zählt als offener Posten? (Invoice sent + Dunning + ggf. Credit Notes)
2. **Projekt-Finance-Kostenbasis** – Für Projekt-KPIs klären
3. **finance-core-invoices** – Spätere Konsolidierung auf public.finance_invoices prüfen
