# Finance Document Support Runbook (D47, aktualisiert D56)

**Version:** 2026-03-09

## Verfügbare Diagnostik-Tools

| Tool | Pfad | Zweck |
|------|------|-------|
| `diagnoseDocumentHealth()` | `src/lib/company/document-ops.ts` | Einzeldokument-Diagnose (8 Checks) |
| `computeRevisionBackfill()` | `src/lib/company/document-ops.ts` | Revision-Backfill-Berechnung |
| `aggregateDiagnostics()` | `src/lib/company/document-ops.ts` | Batch-Aggregation |
| `checkRetryEligibility()` | `src/lib/company/document-batch-ops.ts` | Mail-Retry-Berechtigung |
| `checkStatusRepairEligibility()` | `src/lib/company/document-batch-ops.ts` | Status-Reparatur-Berechtigung |
| `getDocumentExecutionDecision()` | `src/lib/company/document-execution-flow.ts` | Aktion-Entscheidung |
| `buildDocumentMailHandoff()` | `src/lib/company/document-mail-handoff.ts` | Mail-Readiness |
| `runPrintCheck()` | `src/lib/templates/document-template-integration.ts` | Print-Vorflugcheck |

## Runbook: Rechnung kann nicht versendet werden

### Symptom
User meldet: "Send-Button ist deaktiviert" oder "Send schlägt fehl"

### Diagnose-Schritte

1. **Permission prüfen:**
   ```
   Hat der User `finance.write` oder höher?
   → Server Page prüft: hasAnyPermission(supabase, ["finance.write", "finance.manage"])
   → Wenn false: User hat keine Berechtigung → Rolle/Permission zuweisen
   ```

2. **Status prüfen:**
   ```
   Invoice.status === "draft"?
   → Nur Draft-Rechnungen können versendet werden
   → Wenn Status ≠ draft: Rechnung bereits versendet/bezahlt/storniert
   ```

3. **Mail-Readiness prüfen:**
   ```
   buildDocumentMailHandoff() → status === "ready"?
   → Blocker prüfen: recipientEmail, mailModeEnabled, hasActiveMailIdentity
   → Häufig: Kunde hat keine E-Mail → Kontaktdaten pflegen
   ```

### Lösung
- Permission-Problem → Admin: Rolle zuweisen
- Status-Problem → Kein Versand möglich, Status ist korrekt
- Mail-Readiness → Fehlende Daten nachpflegen (Empfänger-E-Mail, Mail-Settings)

## Runbook: PDF-Export zeigt falsche Daten

### Symptom
PDF enthält veraltete Firmendaten oder falsche Werte

### Diagnose-Schritte

1. **Snapshot prüfen:**
   ```
   Hat die Rechnung einen Snapshot?
   → Invoice.status === "sent"/"paid" → Snapshot sollte existieren
   → getSnapshotOrEffectiveContext() → Snapshot-Daten prüfen
   ```

2. **Snapshot-Inhalt prüfen:**
   ```
   Snapshot enthält Firmendaten zum Zeitpunkt des Versands
   → Nachträgliche Änderungen an Firmendaten betreffen nur neue Dokumente
   → Bestehende Snapshots sind immutable (by design)
   ```

### Lösung
- Snapshot ist korrekt → Daten waren zum Versandzeitpunkt so
- Kein Snapshot → Draft-Rechnungen nutzen Live-Daten → korrekt

## Runbook: Timeline zeigt keine Events

### Symptom
DocumentAuditTimeline ist leer oder unvollständig

### Diagnose-Schritte

1. **documentMeta prüfen:**
   ```
   Server Page → documentMeta wird an Client übergeben?
   → createdAt, sentAt, snapshotPresent, revisionNumber vorhanden?
   ```

2. **buildTimelineEvents Eingabe prüfen:**
   ```
   buildTimelineEvents({ createdAt, status, sentAt, snapshotPresent, ... })
   → Mindestens "created" Event muss erscheinen
   → "sent" nur wenn sentAt !== null
   → "snapshot_created" nur wenn snapshotPresent === true
   ```

### Lösung
- Fehlende Daten → DB-Prüfung: sentAt, snapshot-Eintrag
- Events sind korrekt für den aktuellen Status

## Runbook: Revision-Nummern fehlen

### Symptom
Dokument zeigt keine Revision-Nummer oder "Rev. 0"

### Diagnose-Schritte

1. **computeRevisionBackfill prüfen:**
   ```
   computeRevisionBackfill({ documentId, currentRevisionNumber: null, currentIsCurrentRevision: null })
   → needsBackfill === true? → Backfill nötig
   → updates: { revisionNumber: 1, isCurrentRevision: true }
   ```

2. **Berechtigung für Backfill:**
   ```
   Erfordert finance.manage
   ```

### Lösung
- Backfill via `computeRevisionBackfill()` berechnen
- DB-Update mit berechneten Werten (nur durch Engineering/Admin)

## Runbook: Mail-Execution Status "failed"

### Symptom
Outbound-Message zeigt Status "failed" oder "permanent_failure"

### Diagnose-Schritte

1. **Fehlermeldung prüfen:**
   ```
   finance_plus.outbound_messages → last_error_code, last_error_message
   ```

2. **Retry-Berechtigung prüfen:**
   ```
   checkRetryEligibility({ executionStatus: "failed", attemptCount: X })
   → eligible === true? → Retry möglich
   → Max 3 Versuche
   ```

3. **Fehlerklassifikation:**
   ```
   classifyError(errorCode)
   → "transient" (NETWORK_ERROR, TIMEOUT) → automatischer Retry
   → "permanent" (INVALID_RECIPIENT) → Daten korrigieren, dann Resend
   ```

### Lösung
- Transient → Retry (finance.write)
- Permanent → Daten korrigieren → Resend (finance.manage)

## Wann Engineering-Eskalation nötig ist

| Situation | Grund |
|-----------|-------|
| Snapshot ist korrupt/inkonsistent | Immutable Daten → kein Support-Fix |
| DB-Schema-Fehler | Migration/Schema-Problem |
| Permission-System nicht funktionsfähig | RPC-Fehler `check_permission` |
| Massenhaft fehlende Revision-Nummern | Batch-Migration durch Engineering |
| Template-Rendering produziert ungültiges PDF | pdf-lib Bug oder Layout-Problem |

## UI-Pfade für Support (D56)

| Support-Aktion | UI-Pfad | Berechtigung |
|---------------|---------|-------------|
| Invoice Detail / Health prüfen | `/dashboard/finance/invoices/{id}` | finance.read |
| Offer Detail / Health prüfen | `/dashboard/finance/offers/{id}` | finance.read |
| Audit-Log einsehen | `/dashboard/finance/finance-core-audit` | finance.read |
| Outbound-Status prüfen | `/dashboard/finance/finance-plus-outbound` | finance.read |
| Template-Status prüfen | `/settings/templates/library/{id}` | templates.manage |
| Nummernsequenzen prüfen | `/settings/modules/finance/sequences` | finance.read |
| Batch-Ops (Retry/Repair) | DocumentBatchOpsPanel (Komponente) | finance.manage |

### Support-Flow (D56)

1. **Diagnose**: Health-Indikator prüfen (`DocumentHealthIndicator`)
2. **Klassifikation**: Fehler-Schweregrad (error/warning/info) bestimmen
3. **Aktion**: Wenn Support-lösbar → Recovery via UI. Wenn nicht → Eskalation.
4. **Eskalationsgrenzen**: `error`-Severity im Health-Check = Engineering erforderlich
