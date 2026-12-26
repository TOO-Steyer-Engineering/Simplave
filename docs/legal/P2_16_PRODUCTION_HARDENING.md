# P2.16 Production Hardening & Ops Handover

## Query Pushdown
- getResolutionsForTenant: excludeClosed-Filter auf DB-Ebene
- Reduzierte Datenmenge bei Queue-, Reporting- und Ownership-Pfaden

## Performance-Härtung
- Queue: Filter/Sort/Page in Memory (Semantik unverändert)
- Reporting: Count-Queries für closed/recent, open reviews
- Assignment/Routing: Keine unnötigen Mehrfachberechnungen

## End-to-End Governance
- Szenarien: Standardfall, Eskalation, Exception, Audit, Assignment/Routing
- Tests: legal-p216-end-to-end-governance.test.ts

## Bekannte Skalierungsgrenzen
- Queue-Limit 5000 Resolutionen pro Tenant (konfigurierbar)
- loadGovernanceOperationsDashboard: Parallele Fetches (keine Deduplizierung)
- Große Tenants (>2000 offene Fälle): Paging empfohlen

## Build/Ops
- Reproduzierbar: npm run build && npx vitest run
- Lock: Bei Build-Abbruch `npm run build:clean` verwenden (entfernt .next/lock vor Build)
