# UI Legal Entity Selection Rules (D14)

**Version:** 2026-03-08

## Sichtbarkeitsregeln

### Selector anzeigen wenn:
- Mehr als 1 gültiger Rechtsträger existiert (active Legal Entities > 1)
- ODER bereits ein expliziter `legal_entity_id`-Wert gesetzt ist

### Selector verbergen wenn:
- Kein gültiger Rechtsträger vorhanden
- Nur 1 aktiver Rechtsträger und kein expliziter Wert gesetzt

### Summary anzeigen wenn:
- Selector verborgen, aber effektiver Rechtsträger existiert
- Datensatz hat explizite `legal_entity_id`
- Fallback auf Primary soll erklärt werden

## Badge-Typen

| Badge | Bedeutung |
|-------|-----------|
| Primary | Ist der primäre Rechtsträger |
| Explicit | Explizit gesetzt |
| From Project | Vom Projekt übernommen |
| Fallback | Fallback auf Primary |
| Missing | Kein Rechtsträger verfügbar |

## Komponenten

### LegalEntitySelector
- Props: `tenantId`, `value`, `onChange`, `disabled`, `error`
- Lädt aktive Legal Entities des Tenants
- Zeigt Primary-Badge
- Unterstützt `readOnly` und `error` States

### LegalEntitySummary
- Props: `legalEntityName`, `source`, `isPrimary`, `showWarning`
- Zeigt effektiven oder expliziten Rechtsträger
- Fallback-Hinweis bei Primary
- Warning bei fehlendem Rechtsträger
