# Finance CSV-Export — Boundary & Vertrag

**Version:** 2026-03-26  
**JSON:** `finance_export_contract_boundary_polish_implementation.json` v1.0.0 · Konsolidierung Excel/CSV: `finance_export_excel_csv_consolidation_implementation.json` v1.0.0

## Zweck

Operative Finance-CSV-Exporte tragen **Preamble-Zeilen** (`# …`) vor dem tabellarischen Inhalt. Darin sind **Zeitanker** (`generated_at`), **Scope**, **Währungssemantik** und **Grenzen** (keine Management-Gesamtwahrheit, keine stillen Cross-ISO-Summen) festgehalten — **ohne** neue KPI- oder Reporting-Logik.

## Gepolischte Pfade

| Route | Contract-ID | Inhalt |
|-------|-------------|--------|
| `open-items/export.csv` | `finance_open_items_v1` | `listOpenItems`, max. 5000 Zeilen; Filter wie UI inkl. `asOf` / `dueSlice` |
| `payments/export.csv` | `finance_payments_ledger_v1` | Vollständiger Tenant-Snapshot `finance_payments`, Sortierung `created_at` desc; Trennzeichen **Komma** |
| `payments/export-excel.csv` | `finance_payments_ledger_v1` | **Gleiche** Daten und Spalten wie `export.csv`; Preamble mit Zusatzzeile zum **Semikolon**-Delimiter (Excel/Locale); gemeinsame Logik `finance-payments-ledger-export.ts` |
| `finance-plus-receivables-analytics/export.csv` | `finance_plus_receivables_analytics_v1` | Plus-Addon; gefilterte Teilmenge aus Open Items (max. 2000 Quellzeilen) |

## Gemeinsame Regeln

- **Währung:** Beträge in **Minor Units** pro Zeile bezogen auf `currency_code`; gemischte ISO-Codes nicht ohne Wechselkurs summieren.
- **Kein Cross-Domain-Rollup:** Exporte sind **operativ / zeilenbasiert**, keine verdichtete Management-Netto-Zeile.
- **Encoding:** UTF-8 mit BOM (`\ufeff`) für Excel-Kompatibilität; Open Items und Plus nutzen `;` als Trennzeichen; Zahlungen **`export.csv`** mit `,`, **`export-excel.csv`** mit `;` (gleicher Vertrag, anderer Delimiter).
- **Payments — Konsistenz geschlossen:** Beide Zahlungsrouten rufen `financePaymentsLedgerRowsFromDb` auf; Spalten und Cent-Rundung sind **nicht** dupliziert. Abweichungen ausschließlich: Delimiter, `formatFinancePaymentsLedgerPreamble(true|false)`, `filename` im `Content-Disposition`.

## Audit-Spiegel

Siehe `docs/internal/exports_audit.md` (Finance – Payments) — mit diesem Dokument abgestimmt, keine „halb konsolidierten“ Exportpfade.

## Querverweise

- [FINANCE_SNAPSHOT_BUNDLE.md](./FINANCE_SNAPSHOT_BUNDLE.md)  
- [FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md](./FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md)
