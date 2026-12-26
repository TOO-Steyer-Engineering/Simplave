# Document Chain Rules (D16)

**Version:** 2026-03-08

## Dokumenttypen und Status

| Dokumenttyp | Statuskette | Snapshot-Pflicht |
|-------------|-------------|------------------|
| Quote (Angebot) | draft → sent → accepted/rejected | Ab `sent` (finalisiert) |
| Invoice (Rechnung) | draft → sent → paid/void/overdue | Ab `sent` |
| Credit Note (Gutschrift) | draft → sent → paid/void | Ab `sent` |

## Einheitliche Auflösungsregeln

### Legal Entity Resolution

```
explicit_document_legal_entity_id
  → project_legal_entity_id (wenn dokumentgebunden)
    → primary_legal_entity (Fallback)
```

### Template Resolution

```
explicit_template_selection
  → legal_entity_specific Template (wenn legal_entity_id gesetzt)
    → tenant_default Template
```

### Snapshot-Nutzung

| Status | Verhalten |
|--------|-----------|
| draft | Live-Daten (kein Snapshot erforderlich) |
| sent / finalisiert | Snapshot-Pflicht: Snapshot bei Statuswechsel erzeugen |
| Re-Render | Persistierter Snapshot autoritativ |

## Re-Render-Regeln

- Einmal persistierter Snapshot bleibt autoritativ.
- Keine automatische Neuberechnung oder Überschreibung.
- Stammdatenänderungen betreffen nur neue Dokumente.

## Legacy-Dokumente

- Dokumente ohne Snapshot: Warning + Live-Fallback.
- Keine stille Migration alter Dokumente.
- Provenance markiert Quelle als `legacy_live_fallback`.
