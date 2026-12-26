# Document Search, KPI and Reporting Surfaces (P25)

**Version:** 2026-03-10

## Implementierung

### DocumentKpiSummary Component

**Datei:** `src/components/company/DocumentKpiSummary.tsx`

Shared Component zur Darstellung von Dokument-KPIs:

| Feature | Beschreibung |
|---------|-------------|
| Total Documents | Gesamtzahl aller Dokumente |
| Draft Rate | Anteil Entwürfe in Prozent |
| Completion Rate | Abschlussquote in Prozent |
| By Type Breakdown | Pro Dokumenttyp: Total + Done% |
| Customizable Labels | i18n-fähige Label-Props |
| Dark-Mode | ✅ |

### Nutzung mit document-kpi.ts

```typescript
import { computePlatformKPI } from "@/lib/company/document-kpi";
import { DocumentKpiSummary } from "@/components/company/DocumentKpiSummary";

const kpi = computePlatformKPI([
  { documentType: "invoice", statusCounts: { draft: 5, paid: 20 } },
  { documentType: "offer", statusCounts: { draft: 3, accepted: 7 } },
]);

<DocumentKpiSummary kpi={kpi} labels={{
  totalDocuments: t("documentKpi.total"),
  draftRate: t("documentKpi.draftRate"),
  completionRate: t("documentKpi.completionRate"),
  byType: t("documentKpi.byType"),
}} />
```

## Bestehende Such- und Reporting-Flächen

| Fläche | Modul | Typ | Status |
|--------|-------|-----|--------|
| Document Registry | Finance | Suche + Filter | ✅ Produktiv (P16) |
| Finance Audit | Finance | Audit-Log | ✅ Produktiv |
| HR Audit | HR | Audit-Log + Export | ✅ Produktiv |
| HR Reporting | HR | KPI-Dashboard | ✅ Produktiv |
| Projects Reports | Projects | Status/KPI/Heatmaps | ✅ Produktiv |
| KPI Library | Plattform | Pure Functions | ✅ Produktiv (P17) |
| KPI Summary | Plattform | UI Component | ✅ Produktiv (P25) |

## Kennzahlen-Definition

| KPI | Berechnung | Quelle |
|-----|-----------|--------|
| Total Documents | Summe aller Dokumente | Alle Dokumenttabellen |
| Draft Rate | draft / total | document-kpi.ts |
| Completion Rate | (paid+finalized+accepted+completed+sent) / total | document-kpi.ts |
| Type Breakdown | Pro Typ: Total + Completion Rate | document-kpi.ts |

## Keine Migration erforderlich

P25 erstellt nur UI-Komponenten.
