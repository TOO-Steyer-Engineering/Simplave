# Finance Document Type Alignment (D45)

**Version:** 2026-03-09

## Bestehende Finance-Dokumenttypen

| Dokumenttyp | DB-Tabelle | UI/Routen | Plattform-Status | Klassifikation |
|-------------|------------|-----------|-----------------|----------------|
| **Offers (Angebote)** | `finance.offers` | Vollständig (List, Detail, Actions) | ✅ Platform-native | Kanonisch |
| **Invoices (Rechnungen)** | `finance.invoices` | Vollständig (List, Detail, Actions, PDF, CSV) | ✅ Platform-native | Kanonisch |
| **Orders (Aufträge)** | `finance.orders` | Teilweise (List, Detail "Coming Soon") | ⚠️ Partiell | Scaffolded |
| **Credit Notes (Gutschriften)** | – (nur in Libs/i18n) | – | ⚠️ Nur Library-Support | Vorbereitet |

## Varianten ohne eigene DB-Tabelle

| Variante | Status | Vorkommen |
|----------|--------|-----------|
| Delivery Notes (Lieferscheine) | Nicht vorhanden | – |
| Order Confirmations (Auftragsbestätigungen) | Nur in Spec erwähnt | `self-implementation_template-integration-spec.json` |
| Proforma Invoices | Nicht vorhanden | – |
| Recurring Invoices | Nicht vorhanden | – |
| Mahnungen | Nur in Spec erwähnt | `self-implementation_template-integration-spec.json` |

## Alignment-Entscheidungen

### Offers und Invoices → Platform-native (keine Änderung nötig)

Beide Typen nutzen die D1-D42 Plattform vollständig:
- `DocumentMetaSummary`, `DocumentStatusConsequences`, `DocumentRevisionSummary`
- `DocumentDeliverySummary`, `DocumentMailHandoffStatusComponent`
- `DocumentAuditTimeline` mit `buildTimelineEvents`
- `buildCompanySnapshotForConsumer` bei Status-Wechsel
- `requireFinanceRead/Write/Manage` Permission-Guards

### Orders → Scaffolded, bewusst schmal

- DB-Tabelle (`finance.orders`) existiert mit Status-Feld (open/completed/cancelled)
- Listenseite existiert, Detail "Coming Soon"
- **Erlaubte Abweichung:** Orders haben keinen eigenständigen Dokumentversand, keine Snapshots, kein Mail-Handoff → diese Plattform-Surfaces sind N/A bis ein Order-Detail implementiert wird
- Number Sequences unterstützen Orders (`core.number_sequences` type = 'order')

### Credit Notes → Nur Library-Vorbereitung

- `DocumentChainType` enthält `credit_note` (D16)
- `effective-context.ts` hat Consumer `credit_note_pdf` mit Snapshot-Pflicht
- i18n-Labels existieren in allen 8 Sprachen
- **Keine DB-Tabelle, keine UI-Routen** → wird erst bei Implementierung plattform-nativ
- Keine Code-Änderung nötig, Library-Support steht bereit

## Nicht implementierte Varianten → Bewusst nicht erstellt

| Variante | Begründung |
|----------|------------|
| Delivery Notes | Kein Codebase-Evidence, keine DB-Tabelle, kein Scaffolding |
| Proforma Invoices | Kein Codebase-Evidence |
| Recurring Invoices | Nur in HR (is_recurring), nicht in Finance |
| Mahnungen | Nur in Template-Spec erwähnt, keine Infrastruktur |

**Regel:** D45 erstellt keine spekulativen neuen Dokumenttypen. Nur vorhandene werden aligniert.
