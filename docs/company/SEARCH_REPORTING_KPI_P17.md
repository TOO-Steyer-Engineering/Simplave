# Search, Reporting and KPI on Document Basis (P17)

**Version:** 2026-03-10

## Inventurergebnis

| Bereich | Status vor P17 |
|---------|---------------|
| Finance Audit | ✅ Vorhanden (`finance-core-audit`) |
| HR Audit | ✅ Vorhanden (`hr-core-audit`) |
| HR Reporting/KPIs | ✅ Vorhanden (`hr-plus-reporting`) |
| Projects Reports | ✅ Vorhanden (Status, KPI, Heatmaps) |
| Document Registry | ✅ Vorhanden (P16) – modulübergreifende Suche |
| Dokumenten-KPIs | ❌ Nicht vorhanden |

## Implementierung

### Document KPI Library

**Datei:** `src/lib/company/document-kpi.ts`

Pure Functions für dokumentbasierte Kennzahlen:

| Funktion | Beschreibung |
|---------|-------------|
| `computeTypeKPI` | KPI für einen Dokumenttyp (Total, Draft-Rate, Completion-Rate) |
| `computePlatformKPI` | Aggregierte KPI über alle Dokumenttypen |

### Kennzahlen

| KPI | Beschreibung | Berechnung |
|-----|-------------|-----------|
| Total Documents | Gesamtzahl Dokumente | Summe aller Statuseinträge |
| Draft Rate | Anteil Entwürfe | draft / total |
| Completion Rate | Abschlussquote | (paid + finalized + accepted + completed + sent) / total |
| Status Breakdown | Verteilung nach Status | Zählung pro Status |

### Completed-Status-Klassifikation

| Status | Gilt als abgeschlossen |
|--------|----------------------|
| paid | ✅ |
| finalized | ✅ |
| accepted | ✅ |
| completed | ✅ |
| sent | ✅ |
| draft | ❌ (Draft) |
| void | ❌ (Storniert) |
| rejected | ❌ (Abgelehnt) |
| cancelled | ❌ (Abgebrochen) |

## Bestehende Such- und Reporting-Flächen (wiederverwendet)

| Fläche | Modul | Beschreibung |
|--------|-------|-------------|
| Document Registry (P16) | Finance | Modulübergreifende Suche nach Nummer, Typ, Status |
| Finance Audit | Finance | Audit-Log mit Entity-Type-Filter |
| HR Audit | HR | Audit-Log mit Export |
| HR Reporting | HR | KPI-Dashboard (Headcount, Payroll, etc.) |
| Projects Reports | Projects | Status, Milestones, Budget, KPI-Cockpit |

## Tests

**Datei:** `src/lib/company/document-kpi.test.ts`

- 6 Tests für `computeTypeKPI` und `computePlatformKPI`
- Korrektheit der Draft-Rate und Completion-Rate
- Aggregation über mehrere Typen
- Edge Cases (leere Eingaben)

## Keine Migration erforderlich

P17 erstellt nur pure Library-Funktionen und Tests.
