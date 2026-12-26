# Document Render, Preview and Print Rules (D30)

**Version:** 2026-03-08

## Zentrale Render-Pipeline

Alle Dokument-Ausgabepfade (Preview, Print, PDF-Export) MÜSSEN denselben Render-Kontext verwenden:

```
getDocumentRenderContext() → DocumentChainContextResult
  ├── Legal Entity (resolveDocumentLegalEntity)
  ├── Template (resolveDocumentTemplate)
  ├── Company Data (Snapshot oder Live via getSnapshotOrEffectiveContext)
  └── Print-Check (runPrintCheck)
```

## Regeln

1. **Single Source:** Preview, Print-Check und PDF-Erzeugung verwenden identische Quellen für Template, Legal Entity, Snapshot und Revision.
2. **Snapshot-first:** Snapshot-pflichtige Status dürfen NICHT mit unstabilem Live-Kontext gerendert werden.
3. **Kein Ad-hoc:** Keine per-UI oder per-Route Zusammenstellung von Render-Daten. Immer `getDocumentRenderContext()` nutzen.
4. **Print-Check vor Render:** Vor jeder PDF-Erzeugung wird `runPrintCheck()` ausgeführt. Bei Blockern wird kein PDF erzeugt.

## Bestehende Pfade (konsolidiert)

| Pfad | Funktion | Status |
|------|----------|--------|
| `/settings/templates/library/[id]/preview.pdf` | Template-Preview mit Branding | ✅ Nutzt `getEffectiveCompanyContext` |
| `/invoices/[id]/export.pdf` | Invoice PDF-Export | ✅ Nutzt `getSnapshotOrEffectiveContext` |

## Print-Check Blocker

| Blocker | Bedingung |
|---------|-----------|
| Kein Template | Template-Resolution gibt `null` zurück |
| Kein Snapshot | Status verlangt Snapshot, keiner vorhanden |
| Keine Dokumentnummer | Warnung (kein harter Blocker) |
| Kein Rechtsträger | Warnung (kein harter Blocker) |

## Render-Kontext-Zusammensetzung

```typescript
DocumentRenderPipelineInput {
  tenantId, documentType, documentId, documentNumber,
  lifecycleStage, legalEntityId, templateId, documentTypeId,
  persistedSnapshot
}
  ↓
DocumentRenderPipelineResult {
  chainContext: DocumentChainContextResult,
  printCheck: PrintCheckResult,
  canRender: boolean,
  renderBlockers: string[]
}
```
