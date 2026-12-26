# Finance Document Failure Mode Guide (D47)

**Version:** 2026-03-09

## Failure Mode Übersicht

| # | Failure Mode | Schweregrad | Häufigkeit | Support-lösbar |
|---|-------------|------------|------------|----------------|
| 1 | Fehlende Empfänger-E-Mail | Niedrig | Häufig | ✅ Ja |
| 2 | Permission verweigert | Niedrig | Häufig | ✅ Ja |
| 3 | Snapshot fehlt bei finalem Dokument | Mittel | Selten | ⚠️ Teilweise |
| 4 | PDF-Export fehlerhaft | Mittel | Selten | ⚠️ Teilweise |
| 5 | Mail-Execution permanent failed | Mittel | Selten | ✅ Ja |
| 6 | Revision-Nummern inkonsistent | Niedrig | Legacy | ⚠️ Engineering |
| 7 | Template nicht auflösbar | Mittel | Selten | ✅ Ja |
| 8 | Timeline-Events fehlen | Niedrig | Selten | ⚠️ Diagnose |

## Detaillierte Failure Modes

### FM1: Fehlende Empfänger-E-Mail

**Erkennung:** `DocumentMailHandoffStatus` zeigt Blocker "Kein Empfänger"
**Ursache:** Kunde hat keine E-Mail-Adresse gespeichert
**Diagnose:** `buildDocumentMailHandoff() → blockers includes "missing_recipient"`
**Behebung:** Kunden-Kontaktdaten pflegen (E-Mail ergänzen)
**Boundary:** Support kann dies selbstständig lösen

### FM2: Permission verweigert

**Erkennung:** User wird zu `/dashboard?error=forbidden` weitergeleitet
**Ursache:** User hat nicht die nötige Permission (`finance.read/write/manage`)
**Diagnose:** `hasPermission(supabase, "finance.read")` → false
**Behebung:** Admin: Rolle mit entsprechender Permission zuweisen
**Boundary:** Support (Admin-Zugang erforderlich)

### FM3: Snapshot fehlt bei finalem Dokument

**Erkennung:** `diagnoseDocumentHealth() → issue "missing_snapshot_finalized"`
**Ursache:** Status-Wechsel ohne Snapshot (Legacy oder Fehler)
**Diagnose:**
```
diagnoseDocumentHealth({
  documentId, documentType, status: "finalized",
  snapshotPresent: false, hasTemplate: true, ...
})
→ issues: [{ key: "missing_snapshot_finalized", severity: "error" }]
```
**Behebung:** Snapshot nachträglich erzeugen (nur Engineering)
**Boundary:** → Engineering-Eskalation

### FM4: PDF-Export fehlerhaft

**Erkennung:** PDF zeigt falsche Daten oder kann nicht generiert werden
**Ursache:** Snapshot-Daten veraltet oder pdf-lib Fehler
**Diagnose:**
```
runPrintCheck({ ... })
→ blockers: ["no_template"] oder warnings: ["no_legal_entity"]
```
**Behebung:**
- Fehlende Template → Template zuweisen/aktivieren
- Fehlende Legal Entity → Legal Entity zuweisen
- Snapshot-Daten korrekt aber veraltet → By Design (Snapshot = Zeitpunkt-Wahrheit)
**Boundary:** Support bei Template/Entity-Problemen, Engineering bei PDF-Rendering-Bugs

### FM5: Mail-Execution permanent failed

**Erkennung:** `finance_plus.outbound_messages.status = 'failed'`
**Ursache:** Provider-Fehler, ungültige Adresse, Auth-Problem
**Diagnose:**
```
classifyError(lastErrorCode)
→ "transient" → Retry möglich
→ "permanent" → Daten korrigieren → Resend
```
**Behebung:**
- Transient: Retry (finance.write) → `checkRetryEligibility()`
- Permanent: Empfänger-Daten korrigieren → Resend (finance.manage)
**Boundary:** Support kann Retry/Resend durchführen

### FM6: Revision-Nummern inkonsistent

**Erkennung:** `diagnoseDocumentHealth() → issue "missing_revision_number"`
**Ursache:** Legacy-Dokumente ohne Revision-Metadaten
**Diagnose:**
```
computeRevisionBackfill({ documentId, currentRevisionNumber: null, ... })
→ needsBackfill: true
→ updates: { revisionNumber: 1, isCurrentRevision: true }
```
**Behebung:** Batch-Backfill durch Engineering
**Boundary:** → Engineering-Eskalation

### FM7: Template nicht auflösbar

**Erkennung:** `runPrintCheck() → blocker "no_template"`
**Ursache:** Kein aktives Template für den Dokumenttyp/Scope
**Diagnose:**
```
checkTemplateReadiness({ hasVersions, activeVersionHasLayout, ... })
→ isReady: false → issues auswerten
```
**Behebung:**
- Template erstellen und aktivieren (templates.manage)
- Lifecycle: draft → review_ready → active
**Boundary:** Support mit templates.manage Permission

### FM8: Timeline-Events fehlen

**Erkennung:** DocumentAuditTimeline zeigt weniger Events als erwartet
**Ursache:** Fehlende Daten in documentMeta (sentAt, snapshotPresent)
**Diagnose:** Server Page prüfen → documentMeta-Felder vollständig?
**Behebung:** DB-Daten prüfen, ggf. fehlende Werte identifizieren
**Boundary:** Diagnose durch Support, Fix durch Engineering

## Diagnose vs. Reparatur vs. Override

| Aktion | Typ | Permission | Risiko |
|--------|-----|-----------|--------|
| `diagnoseDocumentHealth()` | Diagnose (read-only) | finance.read | Kein |
| `computeRevisionBackfill()` | Diagnose (read-only) | finance.read | Kein |
| `checkRetryEligibility()` | Diagnose (read-only) | finance.read | Kein |
| Mail Retry | Reparatur | finance.write | Niedrig |
| Mail Resend | Reparatur | finance.manage | Mittel |
| Snapshot nacherstellen | Override | Engineering | Hoch |
| Revision-Backfill | Override | Engineering | Mittel |
