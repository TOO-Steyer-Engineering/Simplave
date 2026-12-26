# Document Rendering Hardening Rules (D37)

**Version:** 2026-03-08

## Canonical Render Pipeline

```
Context Resolution (getDocumentRenderContext)
  → Template Resolution (resolveTemplate)
    → Variable Resolution (interpolateTokens + resolveBrandingVar)
      → Print-Check (runPrintCheck)
        → PDF Generation (pdf-lib)
          → Output (preview / download / print)
```

## Rules

1. **Single Pipeline:** Alle Dokument-Outputs (Preview, PDF-Export, Print) MÜSSEN `getDocumentRenderPipeline()` oder `getDocumentRenderContext()` verwenden.
2. **No Bypass:** Invoice/Offer-Seiten dürfen die shared Render-Pipeline nicht mit custom Rendering umgehen.
3. **Print-Check Gate:** `runPrintCheck()` MUSS vor jeder PDF-Erzeugung laufen. Bei Blockern wird kein PDF erzeugt.
4. **Typed Failures:** Render-Fehler werden als typisierte `RenderFailure` zurückgegeben, nicht als unstrukturierte Exceptions.

## Render Failure Model

| Failure | Typ | Handling |
|---------|-----|----------|
| Kein Template aufgelöst | Blocker | Kein Render |
| Kein Snapshot bei finalem Status | Blocker | Kein Render |
| Variable nicht auflösbar | Warnung | Leerer String, Warnung in Output |
| PDF-Erzeugung fehlgeschlagen | Error | Fehlerseite/HTTP 500 |
| Letterhead-PDF nicht ladbar | Warnung | Render ohne Hintergrund |

## Fallback Behavior

- **Fehlende Variablen:** Leerer String (bestehend), Warnung in Print-Check
- **Fehlende Letterhead-PDF:** Render auf leerem A4-Hintergrund
- **Fehlende aktive Version:** Template gilt als nicht aufgelöst → Blocker

## Preview vs. Final Output

| Aspekt | Preview | Final |
|--------|---------|-------|
| Datenquelle | Live-Kontext oder Snapshot | Snapshot (wenn vorhanden) |
| Template | Aktive Version | Zum Zeitpunkt des Snapshots |
| Wasserzeichen | Optional (zukünftig) | Nein |
| Blocker | Als Warnung angezeigt | Als Fehler behandelt |

## Offer/Invoice Parity

Beide Dokumenttypen nutzen denselben Render-Pipeline-Einstieg. Unterschiede nur im `documentType` und den verfügbaren Feldern.
