# Restricted Types Full Productization (P22)

**Version:** 2026-03-10

## Betroffene Typen (aus P20)

| Typ | P20-Reifegrad | P22-Reifegrad |
|-----|--------------|--------------|
| Dunning | ⚠️ Eingeschränkt | ✅ Produktiv |
| Delivery Note | ⚠️ Eingeschränkt | ✅ Produktiv |

## Geschlossene Einschränkungen

### Dunning

| Einschränkung | Vorher | Nachher |
|--------------|--------|---------|
| Detail-Seite | ⏳ | ✅ `/finance-core-dunning/[dunningId]` |
| Create-Seite | ⏳ | ✅ `/finance-core-dunning/new` |
| Registry Detail-Link | Nur Listenlink | ✅ Direktlink zu Detail |
| Shared Components | ❌ | ✅ DocumentMetaSummary, DocumentStatusConsequences |

### Delivery Note

| Einschränkung | Vorher | Nachher |
|--------------|--------|---------|
| Detail-Seite | ⏳ | ✅ `/finance-core-delivery-notes/[deliveryNoteId]` |
| Create-Seite | ⏳ | ✅ `/finance-core-delivery-notes/new` |
| Registry Detail-Link | Nur Listenlink | ✅ Direktlink zu Detail |
| Shared Components | ❌ | ✅ DocumentMetaSummary, DocumentStatusConsequences |

## Bewusst nicht anwendbare Funktionen

| Funktion | Dunning | Delivery Note | Begründung |
|---------|---------|--------------|-----------|
| Mail-Versand | ⏳ Später | ❌ N/A | Dunning: Mahnversand sinnvoll; Delivery Note: internes Dokument |
| PDF-Export | ⏳ Später | ⏳ Später | Benötigt Template-Erstellung |
| Revision-System | ❌ N/A | ❌ N/A | Mahnungen/Lieferscheine werden nicht revisioniert |

## Capability-Matrix (aktualisiert)

| Capability | Dunning | Delivery Note |
|-----------|---------|--------------|
| DB-Tabelle | ✅ | ✅ |
| Listenseite | ✅ | ✅ |
| Detail-Seite | ✅ | ✅ |
| Create-Seite | ✅ | ✅ |
| Navigation | ✅ | ✅ |
| Registry | ✅ | ✅ |
| Status-Badge | ✅ | ✅ |
| DocumentMetaSummary | ✅ | ✅ |
| DocumentStatusConsequences | ✅ | ✅ |
| Permission Guard | ✅ | ✅ |
| i18n (8 Sprachen) | ✅ | ✅ |

## Keine Migration erforderlich

P22 erstellt nur neue UI-Seiten und i18n-Keys.
