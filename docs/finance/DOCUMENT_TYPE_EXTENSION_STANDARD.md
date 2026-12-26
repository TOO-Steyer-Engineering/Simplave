# Document Type Extension Standard (D54)

**Version:** 2026-03-09

## Zweck

Operativer Standard für das Hinzufügen neuer Dokumenttypen zur Finance-Document-Plattform.
Basiert auf dem Extension Contract (D45) und den Erfahrungen aus Orders (D52) und Credit Notes (D53).

## Implementierungsraster

### Phase 1: Library-Registrierung (Pflicht)

| # | Schritt | Datei | Beispiel |
|---|---------|-------|---------|
| 1.1 | `DocumentChainType` erweitern | `src/lib/company/document-lifecycle.ts` | `"order"` hinzufügen |
| 1.2 | Lifecycle Stages definieren | `src/lib/company/document-lifecycle.ts` | `"open"`, `"completed"`, `"cancelled"` |
| 1.3 | Chain-Mapping definieren | `src/lib/company/document-chain.ts` | `order: { draft: "template_preview", final: "order_confirmation_pdf" }` |
| 1.4 | Consumer registrieren | `src/lib/company/effective-context.ts` | `"order_confirmation_pdf"` mit Felder-Liste |
| 1.5 | Consumer zu Snapshot-Pflicht | `src/lib/company/effective-context.ts` | In `SNAPSHOT_REQUIRED_CONSUMERS` aufnehmen |
| 1.6 | `DocumentMetaSummary` Typ erweitern | `src/components/company/DocumentMetaSummary.tsx` | `"order"` zu `documentType` Union |

### Phase 2: i18n (Pflicht, 8 Sprachen)

| # | Schritt | Dateien |
|---|---------|---------|
| 2.1 | Dokumenttyp-Name | `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` |
| 2.2 | Status-Labels | Alle Status in allen Sprachen |

### Phase 3: DB-Tabelle (wenn anwendbar)

| # | Schritt | Datei |
|---|---------|-------|
| 3.1 | Migration mit 14-Digit Timestamp | `supabase/migrations/YYYYMMDDHHMMSS_finance_<type>.sql` |
| 3.2 | Status-Feld mit passenden Enum-Werten | – |
| 3.3 | RLS-Policies | – |

### Phase 4: UI (wenn Detail-Page benötigt)

| # | Schritt | Pattern |
|---|---------|---------|
| 4.1 | Server Page | `requireFinanceRead` + `hasAnyPermission` + `hasPermission` |
| 4.2 | Client Component | Shared Components importieren |
| 4.3 | Server Actions | `requireFinanceWrite/Manage` + `buildCompanySnapshotForConsumer` |

### Phase 5: Tests

| # | Test-Typ | Beschreibung |
|---|---------|-------------|
| 5.1 | Library-Mapping | Typ in document-chain, effective-context |
| 5.2 | Execution Decisions | `getDocumentExecutionDecision` für neuen Typ |
| 5.3 | Permission Guards | Server Actions mit korrekten Guards |
| 5.4 | Smoke | Library-Check im Smoke-Script |

### Phase 6: Dokumentation

| # | Dokument | Inhalt |
|---|---------|--------|
| 6.1 | Flow-Regeln | `docs/finance/FINANCE_<TYPE>_FLOW_RULES.md` |
| 6.2 | Capability-Matrix update | `docs/finance/FINANCE_DOCUMENT_TYPE_ALIGNMENT.md` ergänzen |

## Pflicht vs. Optional

| Capability | Pflicht | Optional | Bedingung Optional |
|-----------|---------|----------|-------------------|
| ChainType-Registrierung | ✅ | – | – |
| Consumer-Registrierung | ✅ | – | – |
| i18n (8 Sprachen) | ✅ | – | – |
| DocumentMetaSummary | ✅ | – | – |
| Permission-Guards | ✅ | – | – |
| Snapshot bei Finalisierung | ✅ | – | – |
| Timeline | ✅ | – | – |
| Revision-System | – | ✅ | Nur wenn Dokumenttyp revidierbar |
| Mail-Handoff | – | ✅ | Nur wenn E-Mail-Versand relevant |
| PDF-Export | – | ✅ | Nur wenn druckbare Darstellung |
| Batch-Ops-Support | – | ✅ | Empfohlen für produktive Typen |

## Anti-Patterns (verboten)

| Anti-Pattern | Korrektur |
|-------------|-----------|
| Copy-Paste einer bestehenden Detail-Page | Shared Components importieren |
| Eigene Permission-Prüfung statt requirePermission | `requireFinanceRead/Write/Manage` verwenden |
| Eigene Snapshot-Logik | `buildCompanySnapshotForConsumer` verwenden |
| Eigene Timeline-Komponente | `DocumentAuditTimeline` + `buildTimelineEvents` verwenden |
| Direkte DB-Abfragen für Rendering | `getSnapshotOrEffectiveContext` verwenden |
| Status-Logik ohne Execution Flow | `getDocumentExecutionDecision` verwenden |

## Referenz-Implementierungen

| Dokumenttyp | Referenz für |
|------------|-------------|
| Invoice | Vollständiger End-to-End-Flow mit PDF, Mail, Timeline |
| Offer | Vollständiger Flow mit Accept/Reject-Lifecycle |
| Order | Minimaler Flow mit reduzierten Capabilities (D52) |
| Credit Note | Library-ready ohne DB/UI (D53) |
