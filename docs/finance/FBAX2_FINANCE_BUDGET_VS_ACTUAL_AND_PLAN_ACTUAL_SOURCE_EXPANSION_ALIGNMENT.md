# FBAX2 — Finance Budget vs. Actual and Plan / Actual Source Expansion Alignment

Ergebnis des Implementierungs-JSON **FBAX2** (`FBAX2_finance_budget_vs_actual_and_plan_actual_source_expansion_alignment.json`): semantische Ausrichtung **vor** einer breiteren Ist-Quellen-Erweiterung, ohne inkompatible Actual-Familien zu vermischen.

## 1. Entscheidung dieses Blocks

| Aspekt | Ergebnis |
|--------|----------|
| Modus | **Alignment-only** — sichtbare Scope-Klarstellung, Doku, i18n |
| Bounded extension (Daten/Service) | **Nein** — keine zusätzliche Ist-Quelle in `budget-vs-actual-service`; Vermischung von Rechnungsumsatz, Cash, AP und FEPR ohne kanonisch definiertes „Blend“-Modell wäre laut Stop-Bedingungen nicht zulässig |
| Nächster großer Schritt | Eigenes Major-Block-Design für **getrennte Sichtmodi** oder explizite Metrik-Selektoren (z. B. Rechnungs-Ist vs. Cash-Ist), jeweils mit eigener Beschriftung und ohne stillschweigende Einer-Zahl |

## 2. Ist-Quellen-Familien-Matrix (Kandidaten)

Felder gemäß JSON: `canonical_source`, `semantic_meaning`, `current_maturity`, `current_ui_usage`, `safe_for_expansion_now`, `must_remain_separate`, `blocked_by`.

| Familie | Kanonische Quelle / Semantik | Reife / Nutzung BvA | safe_for_expansion_now | must_remain_separate | blocked_by (Kurz) |
|---------|------------------------------|---------------------|------------------------|----------------------|---------------------|
| **invoice_issued_actual** | `finance_invoices` — Umsatz nach Ausstellungsmonat (`issue_date`), Status sent/paid/overdue | FBAS1: **einzige** Ist-Spalte | **Ja** (bereits im Kern) | Von Cash/AP/FEPR getrennt halten | — |
| **cash_payment_actual** | `finance_payments` — Zahlungseingang / Cash-Zeitpunkt vs. Rechnung | Nicht in BvA | **Nein** (für BvA-Spalte) | **Ja** — anderes Zeit- und Wirtschaftssemantik-Modell | Fehlendes kanonisches „BvA-Cash-Modus“-Design; kein stillschweigendes Mischen |
| **vendor_ap_cost_actual** | AP / Lieferanten-Kosten | Nicht in BvA | **Nein** | **Ja** — Kosten- vs. Umsatzdomäne | FBAS0/FRAA-Lage; kein gemischtes Total ohne eigenes Konzept |
| **employee_payment_run_actual** | FEPR2: `employee_payment_runs` / `employee_payment_run_items` | Nicht in BvA; eigene Finance-Seiten | **Nein** (für diese BvA-Spalte) | **Ja** — Lohn/Remuneration ≠ Kundenrechnungsumsatz | Globale Regel: FEPR nicht in fremde Actual-Semantik mergen |
| **other_finance_actual_if_found** | z. B. Trend-/Vergleichs-Hub, Forecast-Input | Kontextabhängig | Nur in **eigenen** Routen/Labels | **Ja** | Nicht unter einem generischen „Actual“ ohne Kontext |

## 3. UI-/Modell-Alignment

- **Budget vs. Actual** (`/dashboard/finance/budget-vs-actual`): bleibt **Rechnungsumsatz-Ist** (Ausstellungsmonat); erweiterte Hinweise (FBAX2-Callout) nennen ausgeschlossene Familien explizit.
- **Plan / Budget** (`/dashboard/finance/plan-budget`): Querverweis-Hinweis, dass BvA **nicht** Cash/AP/Payroll-Run bedeutet.
- Keine neuen Selektoren oder gemischten Totals in diesem Block.

## 4. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Service (unveränderte Ist-Semantik) | `src/lib/finance/budget-vs-actual-service.ts` |
| Finance BvA-UI | `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx` |
| Finance Plan-Budget-UI | `src/app/(main)/dashboard/finance/plan-budget/page.tsx` |
| Foundation (Ist-Definition) | `docs/finance/FBAS1_FINANCE_BUDGET_VS_ACTUAL_FOUNDATION.md` |

## 5. Tests & Build

- Optional: `src/lib/finance/__tests__/budget-vs-actual-service.test.ts` (Smoke auf exportierte FBAS1-Konstanten).
- Pflicht: `npm run lint`, `npm run build`.

## 6. Follow-up

- **FBCP1** — separater Cash-Payment-Actual-Modus für BvA (`docs/finance/FBCP1_FINANCE_BUDGET_VS_ACTUAL_CASH_PAYMENT_ACTUAL_MODE.md`).
- Weitere Major-Blocks (AP-Ist, FEPR-BvA-Bezug): siehe Priorisierung (FRAA / FINANCE_NEXT_MAJOR_BLOCK).
