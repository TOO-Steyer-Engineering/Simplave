# Legal Entity Assignment Flow (D12)

**Version:** 2026-03-08

## Zuweisungsregeln

### Projekt (Create / Update)

| Priorität | Quelle | Verhalten |
|-----------|--------|-----------|
| 1 | `explicit_project_legal_entity_id` | Explizit gesetzt → wird persisted |
| 2 | leer / `null` | Semantisch unset → Effective Context löst auf Primary auf |

- Kein erzwungener Primary-Wert bei leerem Feld.
- Nur tenant-eigene `legal_entity_id` akzeptieren.
- Ungültige/tenant-fremde ID → Validierungsfehler (kein stilles Fallback).

### Rechnung (Create)

| Priorität | Quelle | Verhalten |
|-----------|--------|-----------|
| 1 | `explicit_invoice_legal_entity_id` | Explizit im Rechnungsflow gesetzt → gewinnt |
| 2 | `project_legal_entity_id` | Projektgebundene Rechnung → Projekt-Rechtsträger als Default |
| 3 | Primary Legal Entity | Kein Projekt oder Projekt ohne Rechtsträger → Primary |

### Rechnung (Edit)

| Regel | Verhalten |
|-------|-----------|
| Persistierte `legal_entity_id` bleibt autoritativ | Keine automatische Neubindung |
| Manuelle Änderung | Explizite Validierung erforderlich |
| Änderung der Primary oder Projekt-Rechtsträger | Bestehende Rechnungen werden **nicht** umgebunden |

## Fehlerfälle

| Fall | Verhalten |
|------|-----------|
| Ungültige `legal_entity_id` | Validierungsfehler zurückgeben |
| Tenant-fremde `legal_entity_id` | Validierungsfehler zurückgeben |
| Fehlende Primary Legal Entity | Assignment gibt `null` zurück + Warning |
