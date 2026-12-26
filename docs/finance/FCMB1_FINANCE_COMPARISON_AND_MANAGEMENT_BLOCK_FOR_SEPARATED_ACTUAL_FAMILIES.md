# FCMB1 — Finance Comparison and Management Block for Separated Actual Families

## Ziel

Eine begrenzte Finance-Vergleichs-/Management-Oberfläche, die die bereits getrennten Ist-Familien **nebeneinander** sichtbar macht, **ohne** sie zu einer irreführenden „einen Ist-Wert“-Zahl zu verschmelzen.

## Audit-Entscheidungen (Repo)

| Frage | Entscheidung |
|--------|----------------|
| Anker für die Vergleichsschicht | Erweiterung um eine **dedizierte** Seite unter Finance, eng an **Budget vs. Actual** und **Plan/Budget** (gleiche Filter: Monat, Rechtsträger, optional Projekt, Plan-Szenario). Eintrag in der **Vertikal-Navigation** (Sales) neben Budget vs. Actual. |
| Darstellungsmuster | **Tabelle**: eine Zeile pro Währung mit Spalten Plan (FPBF1) und vier getrennte Ist-Spalten (Rechnungsumsatz, Cash, Lieferanten-AP, FEPR). **Keine** Summenzeile über Ist-Familien. |
| Geteilte Filter | **Monat**, **Rechtsträger**, **Plan-Szenario** — für alle Familien; **Projekt** für Plan sowie Rechnungs- und Cash-Ist; **kein** kanonisches `project_id` auf `finance_accounts_payable` und FEPR — bei gesetztem Projektfilter liefern die Loader für AP/FEPR keine Werte (wie in den Einzelmodi). |
| Schwächere Dimensionen | Explizite Hinweise in der UI (Warnung bei Projekt + AP/FEPR; Hinweis bei fehlenden Standorten für Rechnungs-/Cash-Ist). |
| Vermeidung eines „fake one-number actual“ | Keine Total-Spalte; erklärender Copy, dass Spalten nicht addiert werden dürfen. |

## Implementierung

- **Service:** `src/lib/finance/budget-vs-actual-service.ts` — `mergeSeparatedActualFamiliesRows`, `loadSeparatedActualFamiliesComparison` (nutzt dieselben Loader wie die Einzelmodi: FBAS1, FBCP1, FBVC1, FBEP1).
- **UI:** `src/app/(main)/dashboard/finance/actual-families-comparison/page.tsx`
- **Route:** `Routes.finance.actualFamiliesComparison` → `/dashboard/finance/actual-families-comparison`
- **Navigation:** `FinanceSectionTree` + Link von **Budget vs. Actual** zur Vergleichsseite (gleiche Query-Parameter)
- **i18n:** `finance.actualFamiliesComparison.*`, `finance.navigation.actualFamiliesComparison`, `finance.budgetVsActual.linkActualFamiliesComparison` (Locales: de, en, es, fr, it, nl, pl, ru)

## Tests

- `mergeSeparatedActualFamiliesRows` — siehe `src/lib/finance/__tests__/budget-vs-actual-service.test.ts`

## Grenzen (explizit)

- Kein neues Schema; keine neue kanonische Ist-Quelle.
- Keine Projektspezifikation für AP-/FEPR-Ist in dieser Foundation.
- Keine analytische „Management-Kennzahl“ über alle Familien hinweg.

## Follow-up

Nach diesem Block: nächste priorisierte Management- oder Analytics-Erweiterung gemäß Roadmap, oder Rückkehr zu offenen Finance-Items.
