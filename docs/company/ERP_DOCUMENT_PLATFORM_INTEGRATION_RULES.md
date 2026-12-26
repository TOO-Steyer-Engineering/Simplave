# ERP Document Platform Integration Rules (D41)

**Version:** 2026-03-08

## Shared Platform Boundaries

### Document Truth Layer
- **Source of Truth:** `getSnapshotOrEffectiveContext()` für alle Dokument-Datenausgaben
- **Regel:** Kein Rendering-Code darf Dokument-Daten direkt aus der DB lesen, wenn ein Snapshot existiert
- **Ausnahme:** CRUD-Operationen für aktive Entwürfe

### Template Layer
- **Resolution:** `resolveTemplate()` → eindeutig über Scope/Legal Entity/Tenant
- **Lifecycle:** `template-lifecycle.ts` für Status-Prüfungen
- **Variables:** `DOCUMENT_VARIABLE_REGISTRY` als einzige Variablen-Definition
- **Interpolation:** `interpolateTokens()` für Template-Rendering

### Mail Layer
- **Preparation:** `document-delivery.ts` → `document-mail-handoff.ts`
- **Execution:** `mail-execution.ts` (Status-Maschine, Decisions, Tracking)
- **Permissions:** `document-action-permissions.ts`

### Rendering Layer
- **Pipeline:** `document-render-pipeline.ts` (Document Chain → Print-Check → Output)
- **Failures:** `document-render-failures.ts` (typisierte Fehler)
- **Gate:** `runPrintCheck()` vor jeder PDF-Erzeugung

### Timeline Layer
- **Shared Component:** `DocumentAuditTimeline` + `buildTimelineEvents()`
- **Communication Events:** Integration über `communicationEvents`-Parameter

## Approved Integration Patterns

### Pattern 1: Document Detail Page
```
Server Page → fetch data → compute delivery context → compute handoff
Client Page → DocumentAuditTimeline + DocumentDeliverySummary + DocumentMailHandoffStatus
```

### Pattern 2: Document Status Change
```
Server Action → requirePermission → buildCompanySnapshotForConsumer → DB Update
```

### Pattern 3: PDF Generation
```
Route Handler → getSnapshotOrEffectiveContext → (Template Resolution) → pdf-lib → Response
```

### Pattern 4: Batch Operations
```
document-batch-ops.ts → eligibility check → execution → BatchOperationResult
```

## Anti-Patterns (verboten)

| Anti-Pattern | Korrektur |
|-------------|-----------|
| Direkte DB-Abfrage für Rendering-Daten | `getSnapshotOrEffectiveContext()` verwenden |
| Eigene Template-Variable-Registrierung | `DOCUMENT_VARIABLE_REGISTRY` erweitern |
| Lokale Permission-Prüfung in UI | `checkMail*Permission()` oder `requirePermission()` |
| Separate Timeline pro Modul | `buildTimelineEvents()` erweitern |
| Unstrukturierte Fehler bei Rendering | `RenderFailure`-Typ verwenden |
