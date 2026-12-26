# FBVC1 — Finance Budget vs. Actual Vendor AP Cost Actual Mode

Umsetzung gemäß **FBVC1**-JSON: separater **Vendor-/AP-Kosten-Ist**-Modus für Budget vs. Actual und Plan-/Budget-Querverweise, ausschließlich auf Basis kanonischer `public.finance_accounts_payable`-Daten, explizit getrennt vom Modus „Rechnungsumsatz nach Ausstellungsmonat“ (FBAS1) und vom Cash-Payment-Modus (FBCP1). Keine Vermischung mit FEPR oder Vendor-Payment-Run-Prozessdaten.

## 1. Kanonische Semantik „Vendor AP cost actual“

| Aspekt | Definition |
|--------|------------|
| Quelle | Nur `public.finance_accounts_payable` |
| Eingeschlossene Status | `open`, `partially_paid`, `paid` |
| Ausgeschlossene Status | `draft`, `void` |
| Perioden-Bucket | `issue_date` im halb-offenen Fenster `[period_start, period_end_exclusive)` für den gewählten Kalendermonat (gleiche Monatslogik wie FBAS1 für `issue_date`) |
| Betrag | `total_minor` je `currency_code` (keine Quersummierung über Währungen) |
| Ohne Ausstellungsdatum | Zeilen mit `issue_date IS NULL` werden nicht gezählt (Schema verlangt `NOT NULL`) |

## 2. Rechtsträger und Projekt

- **Rechtsträger:** Direkt `legal_entity_id` auf der AP-Zeile; muss exakt dem gewählten Rechtsträger entsprechen. Zeilen mit `legal_entity_id IS NULL` werden **nicht** einbezogen (sichtbare Lücke — keine stillschweigende Heuristik).
- **Projekt:** Die Tabelle `finance_accounts_payable` hat **kein** `project_id`. Ein gesetzter Projektfilter kann für die Ist-Spalte **nicht** kanonisch angewendet werden; die UI zeigt einen expliziten Hinweis; die Ist-Summe bleibt ohne Projektbezug (bzw. leer), während der Plan weiterhin projektgefiltert geladen werden kann.

## 3. UI-Modell

- **GET-Parameter** `actualMode`: fehlt oder `invoice` → Rechnungs-Ist (FBAS1); `cash` → FBCP1; `ap` → FBVC1.
- **Radiogruppe** auf `/dashboard/finance/budget-vs-actual` mit drei Optionen (i18n).
- **Plan / Budget:** Links für Standard (Rechnung), Cash und Vendor-AP; bei Aufruf der Plan-Seite mit `actualMode=cash` bzw. `actualMode=ap` bleibt der Modus in den BvA-Links erhalten.

## 4. Keine Vermischung

- Keine gemeinsame „eine Zahl“ aus Rechnungs-Ist, Cash-Ist und AP-Kosten-Ist; Modi sind getrennt wählbar.
- Keine Nutzung von `finance_payments` (Kundenzahlungen), `employee_payment_runs` / FEPR oder Vendor-Payment-Run-Tabellen für diesen Ist-Modus.

## 5. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Service | `src/lib/finance/budget-vs-actual-service.ts` |
| Finance BvA-UI | `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx` |
| Plan-Budget-UI | `src/app/(main)/dashboard/finance/plan-budget/page.tsx` |
| Tests | `src/lib/finance/__tests__/budget-vs-actual-service.test.ts` |

## 6. Bezüge

- FBAS1: `docs/finance/FBAS1_FINANCE_BUDGET_VS_ACTUAL_FOUNDATION.md`
- FBCP1: `docs/finance/FBCP1_FINANCE_BUDGET_VS_ACTUAL_CASH_PAYMENT_ACTUAL_MODE.md`
- FBAX2: `docs/finance/FBAX2_FINANCE_BUDGET_VS_ACTUAL_AND_PLAN_ACTUAL_SOURCE_EXPANSION_ALIGNMENT.md`
- AP-Domäne: `docs/finance/AP_OPEN_ITEMS_DEFINITION.md`

## 7. Verifikation

- `npm run lint`, `npm run build`
