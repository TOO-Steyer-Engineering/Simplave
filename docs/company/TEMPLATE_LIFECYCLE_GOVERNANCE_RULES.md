# Template Lifecycle and Governance Rules (D36)

**Version:** 2026-03-08

## Lifecycle-Status

| Status | Bedeutung | Editierbar | In Resolution |
|--------|-----------|------------|---------------|
| `draft` | In Bearbeitung | ✅ | ❌ |
| `review_ready` | Bereit zur Prüfung | ✅ (eingeschränkt) | ❌ |
| `active` | Produktiv aktiv | ❌ | ✅ |
| `archived` | Archiviert | ❌ | ❌ (Fallback nur wenn keine aktive) |
| `deprecated` | Auslaufend | ❌ | ✅ (mit Warnung) |

## Lifecycle-Übergänge

```
draft → review_ready → active → deprecated → archived
  ↑                       ↓
  └─────── (new version) ─┘
```

- `draft → review_ready`: Erfordert mindestens eine Version mit Layout
- `review_ready → active`: Erfordert Readiness-Check (s.u.)
- `active → deprecated`: Sanfter Auslauf, Resolution noch möglich mit Warnung
- `deprecated → archived`: Endgültig deaktiviert
- `active → archived`: Direktarchivierung möglich durch `templates.manage`

## Readiness-Check vor Aktivierung

| Prüfung | Blocker |
|---------|---------|
| Mindestens eine Template-Version existiert | ✅ |
| Aktive Version hat Layout (layout_json nicht leer) | ✅ |
| Document Type ist zugeordnet | ✅ |
| Bei `legal_entity_specific`: Legal Entity existiert | ✅ |

## Governance / RBAC

| Aktion | Mindest-Permission |
|--------|-------------------|
| Template anzeigen | Auth (Core) |
| Template erstellen/bearbeiten | `templates.manage` |
| Status → review_ready | `templates.manage` |
| Status → active | `templates.manage` |
| Status → deprecated | `templates.manage` |
| Status → archived | `templates.manage` |
| Version erstellen | `templates.manage` |
| Variable-Registry ansehen | Auth (Core) |

## Fallback-Verhalten

Wenn `resolveTemplate()` keine `active` Vorlage findet:
1. Suche nach `deprecated` (mit Warnung)
2. `null` → kein Template aufgelöst

## Ties to Document Rendering/Snapshot

- Template-Aktivierung ändert nicht automatisch bestehende Snapshots
- Nur neue Dokumente/Renders nutzen die neu aktivierte Vorlage
- Bestehende Snapshots bleiben unverändert (D13/D16 Regeln)
