# Finance — Reporting / Management / Snapshot (Audit-Spiegel)

**Version:** 2026-03-28  
**Typ:** Normatives Doku-Artefakt — **kein** separates Produkt-Feature.

## Zweck

Historisch wurden Querverweise auf ein eigenständiges „Reporting-Management-Snapshot-Audit“ erwartet. Im Repo gibt es **keine** zusätzliche Reporting-/Management-Gesamtfläche neben den bestehenden Modulen. Dieses Dokument **bündelt den Bezug** und verweist auf die maßgeblichen Stellen — ohne neue KPI- oder Netto-Logik.

## Wo die Themen abgebildet sind

| Thema | Maßgebliche Doku / Code |
|--------|-------------------------|
| Read-only **Referenz-/Print-Snapshot** über mehrere KPI-Quellen | [FINANCE_SNAPSHOT_BUNDLE.md](./FINANCE_SNAPSHOT_BUNDLE.md), `snapshot-bundle/page.tsx`, `FinanceSnapshotBundleSection.tsx` |
| **Management Layer Phase 2** (Navigations-Hub, keine Management-Gesamtwahrheit) | [FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md](./FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md), `finance-management-layer-foundation.ts` |
| **CSV-/Export-Boundaries** (kein Cross-Domain-Rollup) | [FINANCE_CSV_EXPORT_BOUNDARIES.md](./FINANCE_CSV_EXPORT_BOUNDARIES.md), `docs/internal/exports_audit.md` |
| **Trend & Vergleich / Outflow** | [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md), [FINANCE_OUTFLOW_TIME_SERIES_UI.md](./FINANCE_OUTFLOW_TIME_SERIES_UI.md) |

## Explizite Grenzen

- Keine **Forecast-Engine**, keine **Management-Netto-Zeile**, keine stillen **Cross-ISO-Summen** — konsistent mit den genannten Dokumenten.
- Ein dediziertes „Reporting-Dashboard“ als weiterer KPI-Hub ist **nicht** Bestandteil dieses Audit-Spiegels; Erweiterungen wären **eigenes** Audit/JSON.

## Querverweise

- [FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md](./FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md)  
- [FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)
