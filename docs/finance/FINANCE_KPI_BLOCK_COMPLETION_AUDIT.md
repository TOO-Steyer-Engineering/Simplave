# Finance — KPI-Block Completion Audit (Abschlussaufzeichnung)

**Version:** 2026-03-29  
**Bezug:** `finance_kpi_block_completion_audit.json` (Audit-Modus) — **keine** Implementierung in diesem Dokument.

## Zweck

Diese Datei **verankert** die repo-basierte Abschlussbewertung des großen Finance-/KPI-Blocks (Foundations, sichtbare Steuerungsflächen, Snapshot, Export, Surface-Polish) und verweist auf die maßgeblichen Artefakte. Sie ersetzt keine produktstrategische Entscheidung; sie dient der **Nachvollziehbarkeit** und Querverlinkung.

## Kernergebnis (Kurz)

- Der KPI-Block gilt als **reif** für die Planung des **nächsten großen Fachblocks** (Details: Priorisierungs-Audit).
- **Nice-to-have-Restpunkte** aus dem Abschlusskontext werden über `finance_kpi_block_nice_to_have_closure_implementation.json` nachgezogen (Doku-Refresh, Snapshot-Audit-Spiegel, Querverweise, Export-Doku/Tests — ohne neuen Fachblock).

## Maßgebliche Quellen

| Dokument | Rolle |
|----------|--------|
| [FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md) | Nächster strategischer Block-Kandidat |
| [FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md](./FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md) | Cross-Surface Boundary / Copy / Drilldown |
| [FINANCE_SNAPSHOT_BUNDLE.md](./FINANCE_SNAPSHOT_BUNDLE.md) | Snapshot-Referenzseite |
| [FINANCE_CSV_EXPORT_BOUNDARIES.md](./FINANCE_CSV_EXPORT_BOUNDARIES.md) | Export-Verträge |
| [FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md](./FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md) | Reporting/Management/Snapshot-Spiegel (normativ) |
| [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md) | Steering/Management-Layer (FSML1+FSML2): kanonische Executive-Fläche `central-steering`, formal abgeschlossener Basic-Kernblock |
| [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md) | FFEC0: Phase-0-Alignment für einen separaten Forecast-/Expected-Cash-Flows-Kern (ohne FSML-Öffnung, ohne Budget/Szenario als Phase-1-Kern) |
| [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md) | FFEC1: read-only Expected-Cash-Flows-Kern (`/dashboard/finance/expected-cash-flows`), Foundation-Badges, kanonische Deep-Links |
| [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) | FFEC2: formaler Abschluss desselben Forecast-Kerns (Microcopy, Boundary-Lock, Basisrouten-Erklärung); Non-Goals Budget/Szenarien/Treasury/BI explizit |
| [FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) | FBAS0: Phase-0-Alignment Budget-vs-Ist / Planwerte / Szenarien; Repo-Quelleneinschätzung; Option A bevorzugt; **kein** Implementierungs-Teil in diesem Dokument |
| [FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) | FPBF0: monetäre Plan-/Budget-Foundation (Soll-Quelle: Zeitraum, Legal Entity, Projekt); Option A; Budget-vs-Ist **out of scope**; **kein** Implementierungs-Teil |
| [FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) | FPSL0: Quelllogik-/Lücken-Audit Finance + Projects **vor** FPBF1/FBAS1 (Erfassung, Zahlungen, Projektbezug); **kein** Implementierungs-Teil |
| [FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md](./FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md) | Governance-/Auditability-Scope; **kein** KPI-Mix in diesen Block. **Vendor Payment Runs (Modell B):** implementierter Strang in `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md` für engen Scope **abgeschlossen** (Closure) — **kein** ausstehender „Governance-Mega-Block“ aus dieser Quelle. |

## Hard Rules (Audit-Kontext)

Keine Migrationen; keine neue KPI-Gesamtwahrheit; keine Forecast-/Netto-/Management-Gesamtlogik aus dem Audit ableiten, wenn der Repo-Stand sie nicht trägt.
