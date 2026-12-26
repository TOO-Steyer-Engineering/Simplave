# D37 Rendering Hardening Inventory

**Version:** 2026-03-08

## Reusable Pieces

| Asset | Pfad | Status |
|-------|------|--------|
| Template Preview PDF Route | `settings/templates/library/[templateId]/preview.pdf/route.ts` | ✅ Nutzt `getEffectiveCompanyContext`, `interpolateTokens` |
| Invoice Export PDF Route | `invoices/[invoiceId]/export.pdf/route.ts` | ✅ Nutzt `getSnapshotOrEffectiveContext` |
| Document Render Pipeline | `src/lib/company/document-render-pipeline.ts` (D30) | ✅ Zentrale Pipeline |
| Print-Check | `src/lib/templates/document-template-integration.ts` → `runPrintCheck()` | ✅ Blocker/Warnungen |
| Execution Flow | `src/lib/company/document-execution-flow.ts` (D31) | ✅ Preview/Print Decisions |
| pdf-lib | `package.json` | ✅ PDF-Erzeugung |
| interpolateTokens | `src/lib/templates/interpolate.ts` | ✅ Variable-Interpolation |
| resolveBrandingVars | `src/lib/templates/resolveBrandingVars.ts` | ✅ Branding-Variablen |

## Duplication Points

- Invoice Export Route baut PDF manuell, nutzt nicht die Template-Pipeline
- Template Preview Route und Invoice Export Route haben separate PDF-Logik

## Edge-Case Risks

- Kein Multi-Page-Handling
- Kein Header/Footer für erzeugte PDFs
- Fehlende Variablen werden stillschweigend zu leeren Strings
- Keine Render-Fehler-Typisierung
