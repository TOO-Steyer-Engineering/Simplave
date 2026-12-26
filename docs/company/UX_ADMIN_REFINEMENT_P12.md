# UX and Admin Refinement (P12)

**Version:** 2026-03-10

## Umgesetzte Verbesserungen

### 1. Gemeinsamer Status-Badge

`DocumentStatusBadge` – einheitliche Status-Darstellung für alle Dokumenttypen:
- Konsistente Farbzuordnung über alle Listen und Detail-Seiten
- Dark-Mode-Support
- Größenvarianten (`sm`, `md`)
- Abdeckung aller Lifecycle-Status (draft, open, sent, finalized, paid, accepted, completed, overdue, rejected, cancelled, void, archived, deprecated, review_ready)

**Datei:** `src/components/company/DocumentStatusBadge.tsx`

### 2. Konsistente Navigation

- Credit Notes in Hauptnavigation integriert (P6)
- Alle 4 produktiven Dokumenttypen in der Finance-Navigation
- Konsistente Reihenfolge: Angebote → Aufträge → Rechnungen → Gutschriften

### 3. Create-Flows

- Alle produktiven Dokumenttypen haben Create-/New-Seiten
- Konsistente Permission-Guards (`requireFinanceWrite`)

## Verbleibende UX-Soft-Spots

| Bereich | Aktueller Zustand | Empfehlung |
|---------|-------------------|-----------|
| Status-Badges in Listen | Inline-Styles pro Seite | `DocumentStatusBadge` nutzen |
| Bulk-Aktionen in Listen | Nicht vorhanden | Batch-Panel pro Liste |
| Detail-Seiten-Actions | Status-Buttons begrenzt | Execution-Flow-Buttons |
| Filter-Persistenz | Kein URL-State | URL-Parameter nutzen (bereits teilweise) |

## Keine Migration erforderlich

P12 erweitert nur UI-Komponenten und Dokumentation.
