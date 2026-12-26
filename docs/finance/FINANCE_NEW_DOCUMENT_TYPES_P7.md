# New Document Types Discovery and Rollout (P7)

**Version:** 2026-03-10

## Inventurergebnis

| Dokumenttyp | Bestandsstatus | Entscheidung |
|------------|---------------|-------------|
| Mahnungen (Dunning) | Nicht vorhanden | ✅ Als Typ registriert |
| Lieferscheine (Delivery Notes) | Nicht vorhanden | ✅ Als Typ registriert |
| Auftragsbestätigungen | Über Orders abgedeckt | ℹ️ Kein separater Typ nötig |

## Auftragsbestätigungen

Auftragsbestätigungen sind keine eigenständigen Dokumenttypen:
- Der Consumer `order_confirmation_pdf` existiert bereits in `effective-context.ts`
- Das Chain-Mapping `order → order_confirmation_pdf` existiert in `document-chain.ts`
- Die PDF-Generierung für Auftragsbestätigungen ist eine Render-Variante des Order-Typs

## Mahnungen (Dunning)

| Eigenschaft | Wert |
|------------|------|
| `DocumentChainType` | `"dunning"` |
| Lifecycle Stages | `draft`, `sent`, `overdue`, `paid`, `void` |
| Statuskette | `draft → sent → (paid \| void)` |
| Fachliche Besonderheit | Bezieht sich auf überfällige Rechnungen |
| Mail-Versand | Ja (primärer Zustellkanal) |
| PDF | Ja (Mahnschreiben) |

### Capability-Matrix Mahnungen

| Capability | Status |
|-----------|--------|
| ChainType | ✅ Registriert |
| Consumer | ✅ `dunning_pdf` registriert |
| Chain-Mapping | ✅ Registriert |
| DocumentMetaSummary | ✅ Typ hinzugefügt |
| DocumentStatusConsequences | ✅ Typ hinzugefügt |
| DB-Tabelle | ⏳ Bei UI-Implementierung |
| UI List/Detail | ⏳ Bei Bedarf (P8) |

## Lieferscheine (Delivery Notes)

| Eigenschaft | Wert |
|------------|------|
| `DocumentChainType` | `"delivery_note"` |
| Lifecycle Stages | `draft`, `finalized`, `void` |
| Statuskette | `draft → finalized → void` |
| Fachliche Besonderheit | Bezieht sich auf Aufträge/Bestellungen |
| Mail-Versand | Optional |
| PDF | Ja (Lieferschein) |

### Capability-Matrix Lieferscheine

| Capability | Status |
|-----------|--------|
| ChainType | ✅ Registriert |
| Consumer | ✅ `delivery_note_pdf` registriert |
| Chain-Mapping | ✅ Registriert |
| DocumentMetaSummary | ✅ Typ hinzugefügt |
| DocumentStatusConsequences | ✅ Typ hinzugefügt |
| DB-Tabelle | ⏳ Bei UI-Implementierung |
| UI List/Detail | ⏳ Bei Bedarf (P8) |

## Plattform-Registrierungen (P7)

- `DocumentChainType`: `"dunning"`, `"delivery_note"` ✅
- `document-chain.ts`: Render-Mappings ✅
- `effective-context.ts`: Consumer `dunning_pdf`, `delivery_note_pdf` ✅
- `DocumentMetaSummary`: Typen hinzugefügt ✅
- `DocumentStatusConsequences`: Typen hinzugefügt ✅

## Keine Migration erforderlich

P7 registriert die Typen nur in Libraries. DB-Tabellen und UI folgen bei Bedarf.
