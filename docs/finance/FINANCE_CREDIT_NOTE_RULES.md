# Finance Credit Note Rules (D53)

**Version:** 2026-03-09

## Credit Notes als Plattform-Dokumenttyp

| Eigenschaft | Wert |
|------------|------|
| `DocumentChainType` | `"credit_note"` (seit D16) |
| Lifecycle Stages | `draft`, `finalized`, `void` |
| DB-Tabelle | – (noch nicht implementiert) |
| Snapshot | Bei `draft → finalized` |

## Fachliche Unterschiede zu Invoices

| Aspekt | Invoice | Credit Note |
|--------|---------|-------------|
| Betragsrichtung | Forderung (positiv) | Gutschrift (negativ) |
| Statuskette | draft → sent → paid → void | draft → finalized → void |
| Revision | Ja (revisionierbar) | Nein (einmal-final) |
| Mail-Versand | Ja | Ja (optional) |
| Bezug zu Invoice | – | Referenz auf Ursprungsrechnung |
| Nummernkreis | Rechnungsnummer | Gutschriftsnummer |

## Statuskette

```
draft → finalized → void
```

- `draft → finalized`: Gutschrift wird wirksam, Snapshot erzeugt
- `finalized → void`: Stornierung (nur finance.manage)

## Capability-Matrix

| Capability | Status | Bemerkung |
|-----------|--------|-----------|
| Chain Context | ✅ Registriert | `credit_note` in DocumentChainType |
| Consumer | ✅ Registriert | `credit_note_pdf` in effective-context |
| Snapshot | ✅ Bereit | Bei Finalisierung |
| Versioning | ❌ N/A | Einmal-final, keine Revisionen |
| Delivery/Mail | ⚠️ Optional | Gutschriften können versendet werden |
| Execution Flow | ✅ Bereit | `getDocumentExecutionDecision` unterstützt credit_note |
| Permissions | ✅ Bereit | finance.write für Finalisierung, finance.manage für Void |
| Timeline | ✅ Bereit | buildTimelineEvents |
| Render Pipeline | ✅ Bereit | Über Template-Pipeline |
| Print Check | ✅ Bereit | runPrintCheck |

## i18n

Labels für `credit_note` existieren bereits in allen 8 Sprachen (seit D16):
- de: "Gutschrift"
- en: "Credit note"

## Plattform-Registrierungen (bereits vorhanden)

- `DocumentChainType`: `"credit_note"` ✅ (D16)
- `effective-context.ts`: Consumer `"credit_note_pdf"` mit Snapshot-Pflicht ✅
- `document-chain.ts`: Render-Mapping `credit_note` ✅
- `DocumentMetaSummary`: `"credit_note"` ✅

## Noch nicht implementiert (bewusst)

| Item | Grund |
|------|-------|
| DB-Tabelle `finance.credit_notes` | Keine bestehende Tabelle – Neuerstellung erst bei fachlichem Bedarf |
| UI-Routen (List, Detail) | Abhängig von DB-Tabelle |
| PDF-Export-Route | Abhängig von UI |
| Nummernsequenz | `core.number_sequences` unterstützt beliebige Typen |
