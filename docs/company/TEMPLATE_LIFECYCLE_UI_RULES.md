# Template Lifecycle UI Rules (D50)

**Version:** 2026-03-09

## Implementierung

Die Lifecycle-UI wurde in die bestehende `TemplateDetailClient.tsx` integriert – keine separate Seite.

## UI-Elemente

| Element | Beschreibung |
|---------|-------------|
| Status-Badge | Farbcodierter Badge zeigt aktuellen Lifecycle-Status |
| Transition-Buttons | Nur gültige Übergänge werden angeboten |
| Readiness-Blocker | Warnung mit Details, wenn Aktivierung blockiert |

## Status-Farben

| Status | Farbe |
|--------|-------|
| draft | Grau |
| review_ready | Blau |
| active | Grün |
| deprecated | Amber |
| archived | Grau (dunkel) |

## Library-Source-of-Truth

Die `template-lifecycle.ts` (D36) bleibt Source of Truth:
- `getValidTransitions()` bestimmt verfügbare Buttons
- `checkTemplateReadiness()` bestimmt Blocker
- `isTemplateEditable()` bestimmt Editierbarkeit

## Permission-Regeln

Alle Lifecycle-Aktionen erfordern `templates.manage` – serverseitig via `updateTemplateMeta` Action.
