# PCFF1 — Projects Cost Forecast Foundation

Erfüllt die **mandatory summary points** des PCFF1-Implementierungs-JSON.

## 1. Gewählter Projects-Anker

| Entscheidung | Begründung |
|----------------|------------|
| **`/dashboard/projects/[projectId]/commercials/budget-forecast`** | Bereits als „Budget / Actual / Forecast“ in Commercials vorgesehen; Name passt zur Kostenprognose; Platzhalter ersetzt statt neuer Route. |
| **Layout** | `requireProjectsRead` statt `requireProjectsPlus`, damit Nutzer mit Projekt-Lesezugriff die Foundation sehen (kein Projects+-Zwang für den Anker). |
| **Navigation** | Link von Commercials **immer** sichtbar (nicht nur Projects+); Rechnungsvorschläge bleiben Projects+. |

## 2. Modell: Read-Model ohne neue DB-Tabelle

- **`loadProjectCostForecastFoundation`** in `src/lib/projects/project-cost-forecast-read-model.ts`
- **Keine** neue Migration: aggregierte, typisierte Zusammenführung bestehender Quellen.

## 3. Eingaben — tatsächlich genutzt

| Quelle | Nutzung |
|--------|---------|
| **FPBF1 + FBSL1** (`finance_plan_budget_lines`, gewähltes Szenario) | Geplante **Kostenbasis** pro Währung (`aggregatePlanBudgetByProject`); Szenario per URL `?scenarioId=` wählbar, sonst Default. |
| **FPTRM1** (`loadProjectFinanceReadModel`) | **Kontext** zu projektverknüpften Ausgangsrechnungen (KPIs, optional Mitgliederzahl) — klar als **Umsatz-/Forderungsseite** beschriftet, nicht als Projektkosten-Ist. |

## 4. Eingaben — nur strukturell / ausgeschlossen

- **FFEC / erwartete Cashflows:** ausgeschlossen; Verweis auf Finance.
- **Budget-vs-Ist:** eigenes Finance-Produkt; Link, keine Duplikation der Logik.
- **Payroll, Zahlungsläufe, AP-Kosten-Ist:** nicht dargestellt (Doku + UI-Liste „excluded“).
- **Kalender-/Zuordnungskosten:** nur Future-Hook-Text, keine Quantifizierung.

## 5. Trennung von Finance

- Projects: **Review/Transparenz**, keine operativen Finance-Aktionen.
- Finance: Rechnungen, Zahlungen, kanonischer Plan, FFEC wo vorhanden.

## 6. Artefakte

| Artefakt | Pfad |
|----------|------|
| Read-Model | `src/lib/projects/project-cost-forecast-read-model.ts` |
| Seite | `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` |
| Layout | `.../budget-forecast/layout.tsx` |
| Tests | `src/lib/projects/__tests__/project-cost-forecast-read-model.test.ts` |
| i18n | `projectCostForecast.*` (8 Locales) |

## 7. Bewusst zurückgestellt

- Personal-/Kalender-getriebene Mengenprognose
- Kostenstellen-Filter in der ersten Ausbaustufe
- Szenario-Engine über FBSL1 hinaus

## 8. Tests & Build

- `npm run test` / Vitest für `resolveActiveScenarioIdForForecast`
- Pflicht: `npm run lint`, `npm run build`
