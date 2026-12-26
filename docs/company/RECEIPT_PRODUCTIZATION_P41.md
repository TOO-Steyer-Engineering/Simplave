# Receipt Productization (P41)

**Version:** 2026-03-13

## Ziel

Receipt / Quittung vom vorbereiteten Typ (P39) zum vollständig produktiven, UI-seitig sichtbaren, registrierten und regelbasiert nutzbaren Dokumenttyp heben.

## Build und Tests

| Prüfung | Ergebnis |
|---------|---------|
| Vitest | ✅ 315 Tests bestanden (22 Dateien, +3 gegenüber P40) |
| Next.js Build | ✅ Compiled successfully |
| Neue Routen | ✅ finance-core-receipts, [receiptId], new |

## Fachliche Regeln

- **Receipt = Zahlungs-/Empfangsbestätigung** (Quittung), kein Ersatz für Invoice oder Credit Note
- **Statusmodell:** `draft` → `finalized` → `void`
- **Pflichtfelder:** receipt_number, payer_name, amount_minor, currency_code, payment_method, issue_date
- **Zahlungsarten:** bank_transfer, cash, card, other
- **Signatur:** not_applicable (keine Signatur erforderlich)
- **Compliance:** standard (keine besondere Aufbewahrungspflicht)
- **Snapshot:** Standard-Regeln (finalized → Snapshot)
- **Unzulässige Aktionen:** Mahnen, Gutschreiben, Zahlungsverknüpfung

## Konsolidierte Reifegrad-Matrix

| # | Typ | Modul | Reifegrad P40 | Reifegrad P41 | Änderung |
|---|-----|-------|:---:|:---:|---|
| 1 | Offer | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 2 | Invoice | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 3 | Order | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 4 | Credit Note | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 5 | Dunning | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 6 | Delivery Note | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 7 | HR Contract | HR | ✅ Produktiv | ✅ Produktiv | – |
| 8 | HR Letter | HR | ✅ Produktiv | ✅ Produktiv | – |
| 9 | Proforma Invoice | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 10 | Project Document | Projects | ✅ Produktiv | ✅ Produktiv | – |
| 11 | **Receipt** | Finance | ⏳ Vorbereitet | **✅ Produktiv** | **P41: Full Rollout** |

**Zusammenfassung: 11 produktiv, 0 eingeschränkt, 0 library-ready, 0 vorbereitet**

## Neue Dateien

### Migration
- `supabase/migrations/20260313084200_finance_receipts.sql` – Tabelle `finance.receipts` mit RLS, Tenant-Isolation, Indizes

### Seiten
- `src/app/(main)/dashboard/finance/finance-core-receipts/page.tsx` – List-Seite (Suche, Statusfilter, Tabelle)
- `src/app/(main)/dashboard/finance/finance-core-receipts/[receiptId]/page.tsx` – Detail-Seite (MetaSummary, ActionBar, Attachments, StatusConsequences)
- `src/app/(main)/dashboard/finance/finance-core-receipts/new/page.tsx` – Create-Seite (Formular mit Validierung)
- `src/app/(main)/dashboard/finance/finance-core-receipts/new/actions.ts` – Server Action `createReceipt`

## Erweiterte Dateien

| Datei | Änderung |
|-------|----------|
| `src/lib/routes.ts` | +`receipts` Route |
| `src/app/(main)/layout.tsx` | +Receipt in Finance-Navigation |
| `src/app/(main)/dashboard/finance/document-registry/page.tsx` | +Receipt-Fetch, +Receipt-Filteroption |
| `src/lib/company/document-signature.test.ts` | +Receipt Signatur-Test |
| `src/lib/company/document-kpi.test.ts` | +Receipt KPI-Aggregationstest |
| `src/lib/permissions/document-action-permissions.test.ts` | +Receipt Compliance-Test |

## Shared Components Integration

| Komponente | Eingebunden in |
|------------|---------------|
| `DocumentStatusBadge` | List + Detail |
| `DocumentMetaSummary` | Detail |
| `DocumentStatusConsequences` | Detail |
| `DocumentActionBar` | Detail (Compliance-Badge, Signatur-Info) |
| `DocumentAttachmentList` | Detail (mit `common.noAttachments`) |
| `DocumentComplianceBadge` | Registry (via bestehende Logik) |

## Plattform-Registrierungen (aus P39, in P41 konsumiert)

| Registry | Status |
|----------|--------|
| `DocumentChainType` | ✅ `"receipt"` |
| `DOCUMENT_CONSUMER_MAP` | ✅ `receipt → template_preview / receipt_pdf` |
| `CONSUMER_REQUIRED_FIELDS` | ✅ `receipt_pdf` |
| `SIGNATURE_CONFIG` | ✅ `not_applicable` |
| `DocumentMetaSummary` prop | ✅ `"receipt"` |
| `DocumentStatusConsequences` prop | ✅ `"receipt"` |

## i18n (alle 8 Sprachen)

| Sprache | Nav-Key | Registry-Typ | financeReceipt Namespace |
|---------|---------|-------------|-------------------------|
| de | ✅ Quittungen | ✅ Quittung | ✅ 25+ Keys |
| en | ✅ Receipts | ✅ Receipt | ✅ 25+ Keys |
| es | ✅ Recibos | ✅ Recibo | ✅ 25+ Keys |
| fr | ✅ Reçus | ✅ Reçu | ✅ 25+ Keys |
| it | ✅ Ricevute | ✅ Ricevuta | ✅ 25+ Keys |
| nl | ✅ Kwitanties | ✅ Kwitantie | ✅ 25+ Keys |
| pl | ✅ Pokwitowania | ✅ Pokwitowanie | ✅ 25+ Keys |
| ru | ✅ Квитанции | ✅ Квитанция | ✅ 25+ Keys |

**i18n-Keys pro Sprache:** nav.receipts, documentRegistry.types.receipt, financeReceipt.{title, subtitle, receiptNumber, payer, amount, currency, paymentMethodLabel, issueDate, referenceText, referenceTextPlaceholder, noItems, newReceipt, createAction, detail.title, status.draft, status.finalized, status.void, paymentMethod.bankTransfer, paymentMethod.cash, paymentMethod.card, paymentMethod.other, errors.missing_fields, errors.invalid_amount, errors.creation_failed}

## Tests (3 neue)

| Test | Datei | Ergebnis |
|------|-------|---------|
| `getSignatureConfig("receipt")` → `not_applicable` | document-signature.test.ts | ✅ |
| `classifyDocumentCompliance("receipt")` → `"standard"` | document-action-permissions.test.ts | ✅ |
| `computePlatformKPI([{ receipt, draft: 2, finalized: 8 }])` | document-kpi.test.ts | ✅ |

## Bewusste Nicht-Ziele (P41)

- Kein Template-Authoring-Flow für Receipt
- Keine externe E-Signatur-Integration
- Keine Finalize-Server-Action (DocumentActionBar Finalize-Button ist disabled, Vorbereitung für spätere Phase)
- Keine PDF-Generierung (receipt_pdf Consumer ist registriert, Template-Erstellung ist separates Thema)
- Attachment-Liste ist mit leerer Liste angebunden (Fetch aus Storage in späterer Phase)

## Restbacklog nach P41

| Thema | Priorität | Status |
|-------|-----------|--------|
| Receipt PDF-Generierung | Hoch | Consumer registriert, Template fehlt |
| Finalize Server-Actions (alle Typen) | Mittel | DocumentActionBar vorbereitet |
| Order/Credit Note/Dunning/Delivery Note PDF | Mittel | Template-Erstellung nötig |
| HR Template-basierter Erstellflow | Niedrig | Plattform bereit |
| E-Signatur-Anbieter | Niedrig | Strategie definiert (P27) |
| Timesheet PDF | Mittel | Nächste Welle (P39) |
| Project Report PDF | Mittel | Nächste Welle (P39) |
| Payslip | Niedrig | Nächste Welle (P39) |
| Retention-Automatik | Niedrig | Klassifikation bereit |
| Mehrstufige Freigabe | Niedrig | Einstufig funktioniert |
| Versionierung (Projects) | Niedrig | Platzhalter |

## Abschlussvalidierung

- ✅ Receipt ist über Navigation erreichbar
- ✅ Receipt besitzt List-, Detail- und Create-Seite
- ✅ Receipt kann erstellt und angezeigt werden
- ✅ Receipt ist in zentraler Registry sichtbar
- ✅ Receipt ist in KPI-/Typauflistungen korrekt enthalten
- ✅ Receipt nutzt zentrale Shared Components konsistent
- ✅ Keine Placeholder-Ansicht im produktiven Pfad
- ✅ Keine Receipt-Hardcodes in UI
- ✅ Alle 8 Sprachen ergänzt
- ✅ Bestehende Dokumenttypen unverändert funktionsfähig
- ✅ 315 Tests grün
- ✅ Build kompiliert erfolgreich
- ✅ 11 produktive Dokumenttypen, 0 vorbereitet
