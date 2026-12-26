# Next Wave Document Type Expansion (P29)

**Version:** 2026-03-10

## Priorisierung der nächsten Dokumenttypen

| Kandidat | Fachlicher Nutzen | Datenbasis | Modulkontext | Priorität |
|----------|------------------|-----------|-------------|-----------|
| Proforma Invoice | Hoch (International) | Invoice-Modell | Finance | ✅ Gewählt |
| Receipt/Quittung | Mittel (Barverkauf) | Invoice-Modell | Finance | ⏳ Nächste Welle |
| Liefervertrag | Niedrig | Vertragsmuster | Projects | ⏳ Später |
| Projektbericht | Niedrig | Projektdaten | Projects | ⏳ Später |

## Proforma Invoice – Rollout nach D54

### Plattform-Registrierung (umgesetzt)

| Schritt | Status |
|---------|--------|
| `DocumentChainType`: `proforma_invoice` | ✅ |
| Consumer: `proforma_invoice_pdf` | ✅ |
| Chain-Mapping: `template_preview → proforma_invoice_pdf` | ✅ |
| `DocumentMetaSummary`: Typ hinzugefügt | ✅ |
| `DocumentStatusConsequences`: Typ hinzugefügt | ✅ |

### Fachliche Beschreibung

| Eigenschaft | Wert |
|------------|------|
| Typ | Proforma-Rechnung |
| Lifecycle | draft → finalized → void |
| Besonderheit | Nicht steuerlich bindend, für Zoll/Import |
| Bezug | Kann auf Offer oder Order verweisen |
| Mail-Versand | Ja (an internationalen Kunden) |
| PDF | Ja (mit "Proforma" Kennzeichnung) |
| Compliance | standard (keine Aufbewahrungspflicht) |

### Noch ausstehend

| Baustein | Grund |
|---------|-------|
| DB-Tabelle | Bei UI-Implementierung |
| UI (List/Detail/Create) | Bei fachlichem Bedarf |
| Navigation | Bei UI-Implementierung |
| i18n | Bei UI-Implementierung |
| Registry-Integration | Bei UI-Implementierung |

## Auswahlbegründung

**Proforma Invoice gewählt**, weil:
1. Internationaler Handel erfordert Proforma-Rechnungen
2. Datenmodell nahezu identisch mit Invoice
3. Template-Pipeline kann Invoice-Templates wiederverwenden
4. Kein neues Berechtigungsmodell nötig (finance.write)
5. Klarer fachlicher Nutzen mit geringem Implementierungsaufwand

## Keine Migration erforderlich

P29 registriert nur den neuen Typ in der Plattform.
