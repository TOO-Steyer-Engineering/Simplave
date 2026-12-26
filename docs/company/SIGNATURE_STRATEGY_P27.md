# Signature Strategy Decision and First Integration (P27)

**Version:** 2026-03-10

## Strategie-Entscheidung

### Signatur-Bedarf pro Dokumenttyp

| Dokumenttyp | Bedarf | Methode | Begründung |
|------------|--------|---------|-----------|
| HR Contract | Erforderlich | Manuelle Unterschrift / E-Signatur | Arbeitsrechtlich bindend |
| Offer | Optional | Interne Freigabe | Geschäftliche Praxis |
| Order | Optional | Interne Freigabe | Interne Bestätigung |
| HR Letter | Optional | Interne Freigabe / Manuell | Je nach Dokumentart |
| Delivery Note | Optional | Manuelle Unterschrift | Empfangsbestätigung |
| Invoice | Nicht anwendbar | – | Elektronische Rechnungen |
| Credit Note | Nicht anwendbar | – | Wie Rechnung |
| Dunning | Nicht anwendbar | – | Automatischer Versand |

### Signatur-Methoden

| Methode | Beschreibung | Status |
|---------|-------------|--------|
| `internal_approval` | Interne Freigabe über Approval-Framework (P18) | ✅ Implementiert |
| `manual_wet_signature` | Druck → Unterschrift → Scan → Upload | ✅ Prozess möglich |
| `external_esignature` | Externer Anbieter (DocuSign, Adobe Sign, etc.) | ⏳ Vorbereitet |
| `none` | Keine Signatur nötig | ✅ |

## Erste Integration

### document-signature.ts

**Datei:** `src/lib/company/document-signature.ts`

| Funktion | Beschreibung |
|---------|-------------|
| `getSignatureConfig` | Konfiguration pro Dokumenttyp |
| `isSignatureRequired` | Prüft ob Signatur erforderlich |
| `isSignatureOptional` | Prüft ob Signatur optional |
| `needsExternalSignature` | Prüft ob externer Anbieter nötig |

### Status-Modell

```
not_started → pending → signed
                      → declined
                      → expired
```

## Bewusst verschoben

| Feature | Begründung |
|---------|-----------|
| E-Signatur-Anbieter-Integration | Erfordert Vertrag + API-Keys + Datenschutzprüfung |
| Signatur-Status in DB | Erst bei produktiver E-Signatur-Nutzung |
| Signatur-UI | Erst bei produktiver E-Signatur-Nutzung |

## Tests

- 9 Tests in `document-signature.test.ts`
- Konfiguration, Pflicht/Optional-Klassifikation, External-Signatur-Bedarf

## Keine Migration erforderlich

P27 erstellt nur Library und Strategiedokumentation.
