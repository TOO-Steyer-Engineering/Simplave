# FPTRM1 — Projects Finance Tracking Read Model Foundation

## Audit summary (Pflichtpunkte aus dem Arbeitsauftrag)

### Gewählter Anker

- **Erweiterte bestehende Route:** `/dashboard/projects/[projectId]/commercials` (Projekt-**Commercials**-Übersicht).
- **Begründung:** Sie ist **real** (Navigation, Unterseiten) und steht in der bevorzugten Reihenfolge an erster Stelle („existing project commercials overview“). Keine neue Projects-Sektion nötig.

### Kandidaten, bewusst nicht als Hauptanker genutzt

- **`/dashboard/projects/reports/budget-vs-ist`:** nur **Coming soon** (Placeholder).
- **`/dashboard/projects/[projectId]/plan/forecast`:** **Plus** + **Coming soon** — nicht als tragfähiger Anker.
- **Neue eigene Seite:** nicht angelegt — ein Anker reicht laut Scope.

### Neue Projects-Seite

- **Nein.** Es wurde genau **eine** bestehende Seite erweitert.

### Eingebundene Finanz-/Projekt-Quellen (Read-Modell)

- **`public.finance_invoices`** mit **`project_id`** (kanonische Ausgangsrechnung, Projektachse FPIBAT1).
- **`public.finance_invoice_project_approvals`** (Freigabe-Status, nur Lesen im UI).
- **`public.finance_customers(name)`** per Embed für Kundennamen in der Tabelle.
- **`public.project_members`** nur für **Anzahl Mitglieder** (Ressourcen-Snapshot, kein Forecast).

### Nicht eingebunden / bewusst zurückgestellt

- **AP / Lieferanten / ausgehende Kosten:** keine belastbare projektbezogene Aggregation in der DB erkennbar → **Placeholder-Text**, keine synthetischen Summen.
- **Employee-Payment-Runs / Lohn:** Quellen zwar im Repo (z. B. Vendor-Payment-Runs), aber **nicht** als projektbezogene Read-only-Kennzahl angebunden → **nur Hinweis-/Strukturblock**.
- **Kalender-/Planungszuweisungen:** nicht als eigene Datenquelle angebunden; **kein** Anspruch auf Forecast — nur struktureller Platz + optional Mitgliederzahl.

### Migrationshinweis (Leserechte)

- **`20260410120000_fptrm1_project_finance_read_rls.sql`:** ergänzt SELECT auf **`finance_invoices`** und **`finance_invoice_project_approvals`** für **Projektmitglieder** mit `projects_core_can_read()`, damit die Projects-Sicht ohne `finance.read` nicht leer bleibt (OR zu bestehenden Finance-Policies).

## Definition of Done (Mapping)

- Read-only Übersicht auf dem gewählten Anker, **sichtbar** über Projekt-Header-Navigation (**Commercials**).
- Keine operativen Finanz-Mutationen auf der Seite.
- Lint/Build: `npm run lint`, `npm run build`.
