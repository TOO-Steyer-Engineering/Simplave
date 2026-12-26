# FBSL1 — Finance Budget Scenario Layer (Minimal Foundation)

Erfüllt die **mandatory summary points** des FBSL1-Implementierungs-JSON und baut auf **FPBF1** und **FBAS1** auf.

## 1. Gewähltes Szenario-/Versionsmodell

| Entscheidung | Begründung |
|----------------|------------|
| **Tabelle `finance_plan_budget_scenarios`** (Header) + **`scenario_id`** auf `finance_plan_budget_lines` | Explizit typisiert, tenant-isoliert, eindeutige Namen pro Tenant; entspricht der JSON-Präferenz „Header + stabile Relation“. |
| **Default-Szenario „Base“** pro Tenant (`is_default = true`, exakt eines pro Tenant) | Bestehende FPBF1-Zeilen werden per Migration auf dieses Szenario gemappt; keine manuelle Datenbereinigung. |
| **Weitere Szenarien** nur als zusätzliche Header-Zeilen (`is_default = false`) | Minimale alternative Planversionen ohne Workflow, Approval oder Simulation. |

## 2. Bestehende FPBF1-Zeilen

- Migration legt `scenario_id` an, setzt alle Zeilen auf das Default-Szenario des jeweiligen Tenants.
- Unique-Constraints schließen Duplikate **pro Szenario** aus (gleiche Dimensionen wie zuvor, plus `scenario_id`).

## 3. Finance-UI (szenariobewusst)

| Seite | Verhalten |
|-------|-----------|
| **Plan / Budget** (`/dashboard/finance/plan-budget`) | Filter „Planversion“, neue Zeilen mit verstecktem `scenario_id`; optional Formular „Weitere Planversion“ (Name, eindeutig pro Tenant). |
| **Budget vs. Ist** (`/dashboard/finance/budget-vs-actual`) | Auswahl **Planversion**; **Ist** unverändert (FBAS1-Semantik); Varianz nur Plan-seitig abhängig vom gewählten Szenario. |

Kein neuer Top-Level-Navigationspunkt.

## 4. FBAS1-Vergleich

- `loadBudgetVsActualComparison` filtert Planzeilen mit `scenario_id`; Ist-Logik unverändert.
- Varianzformeln unverändert (FBAS1).

## 5. Projects

- **Keine** Szenario-Schreiblogik.
- **Read-only:** Karten nutzen das **Default-Szenario** für Plan-/Rollup-Zahlen; Links nach Finance setzen `scenarioId` (Default), damit die Zahlen konsistent bleiben.

## 6. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Migration | `supabase/migrations/20260430140000_fbsl1_finance_plan_budget_scenarios.sql` |
| Szenarien-Service | `src/lib/finance/plan-budget-scenarios-service.ts` |
| Planzeilen-Service | `src/lib/finance/plan-budget-lines-service.ts` (u. a. `scenario_id`, Filter) |
| Budget-vs.-Ist-Service | `src/lib/finance/budget-vs-actual-service.ts` (`scenarioId` in Filtern) |
| Server Actions | `src/app/(main)/dashboard/finance/plan-budget/actions.ts` |

## 7. Bewusst zurückgestellt

- Szenario-Freigaben, Klon-Assistenten, mehrstufige Workflows.
- What-if-Engine, Forecast-Engine, Payroll/AP-Erweiterungen.
- Projects als zweites Plan-/Szenario-System.

## 8. Tests & Build

- `src/lib/finance/__tests__/budget-vs-actual-service.test.ts` (bestehende Kernfunktionen).
- Pflicht: `npm run lint`, `npm run build`.
