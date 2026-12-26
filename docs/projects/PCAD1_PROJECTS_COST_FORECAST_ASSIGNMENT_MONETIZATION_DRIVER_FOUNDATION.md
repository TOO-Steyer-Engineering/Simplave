# PCAD1 — Projects Cost Forecast: Assignment Monetization Driver Foundation

## Mandatory summary (repo audit)

### Assignment drivers used

- **`planning_entries`** (PCCI1) im gewählten Zeitraum: **Kalenderzellen** mit `work_date`, `employee_id`, `project_id`, Planungstyp-Auflösung — als **Treibermengen** (Zählungen je Planungstyp-Label), nicht als €-Satz.
- **FPBF1-Planzeilen** zum **gleichen Projekt** und **aktivem FBSL1-Szenario**: monetäre **Projekt-/Plankontext**-Basis — **teilweise** einordbar (gleiches Projekt), aber **nicht** zeilenweise mit einzelnen Kalendereinträgen verknüpft.

### Monetization bases used

- **Klassifikation** in drei Stufen: `monetizable` / `partial` / `non_monetizable` für **Signalquellen** (statisch dokumentiert), ohne ausstehende €-Treiber aus Kalender.
- **Keine** Multiplikation Assignment × Tarif: Schema bietet **keine** Tarifspalten an `system_planning_types` / `planning_entries`.

### Mappings not found / too weak

- Direktes **Planning-Typ → €**, **Employee → Projekt-Forecast-Stundensatz**, **Kalenderzelle → Planzeile**: **nicht** vorhanden als kanonische Abbildung.

### Result type

- **Driver classification + volume breakdown only** (`calculation_mode: classification_only`). **Keine** partielle €-Berechnung in diesem Block.

### Anchor page

- **`/dashboard/projects/[projectId]/commercials/budget-forecast`** — Abschnitt nach PCCI1-Input, vor PCMR1.

### Avoiding payroll / payment-run overclaim

- UI und Typen: Treiber-Foundation, **keine** Payroll-Wahrheit, **keine** Zahlungsläufe.

### Deferred

- Echte assignment-basierte €-Umrechnung bei späteren Schema-/Tarif-Foundations.

## Code

- `src/lib/projects/project-cost-forecast-assignment-driver-foundation.ts`
- Tests: `src/lib/projects/__tests__/project-cost-forecast-assignment-driver-foundation.test.ts`

## References

- PCCI1, PCMR1, PCFC1 docs unter `docs/projects/`
