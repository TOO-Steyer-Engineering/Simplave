# Proforma Invoice Rollout (P33)

**Version:** 2026-03-10

## Zusammenfassung

Proforma Invoice wurde von library-ready (P29) zu **produktiv** gehoben.

## Implementierte Bausteine

| Baustein | Status | Datei/Ort |
|----------|--------|-----------|
| `DocumentChainType` | ✅ (P29) | `document-lifecycle.ts` |
| Consumer `proforma_invoice_pdf` | ✅ (P29) | `effective-context.ts` |
| Chain-Mapping | ✅ (P29) | `document-chain.ts` |
| `DocumentMetaSummary` | ✅ (P29) | `DocumentMetaSummary.tsx` |
| `DocumentStatusConsequences` | ✅ (P29) | `DocumentStatusConsequences.tsx` |
| Route `proformaInvoices` | ✅ P33 | `routes.ts` |
| Navigation | ✅ P33 | `layout.tsx` |
| List-Seite | ✅ P33 | `finance-core-proforma-invoices/page.tsx` |
| Detail-Seite | ✅ P33 | `finance-core-proforma-invoices/[proformaInvoiceId]/page.tsx` |
| Create-Seite | ✅ P33 | `finance-core-proforma-invoices/new/page.tsx` |
| Registry-Integration | ✅ P33 | `document-registry/page.tsx` |
| Signatur-Config | ✅ P33 | `document-signature.ts` |
| i18n (8 Sprachen) | ✅ P33 | `de/en/es/fr/it/nl/pl/ru` |
| Tests (Signatur, KPI, Compliance) | ✅ P33 | Erweiterte Testdateien |

## Abgrenzung zu Invoice und Offer

| Eigenschaft | Invoice | Offer | Proforma Invoice |
|------------|---------|-------|-----------------|
| Steuerrechtliche Wirkung | Ja | Nein | **Nein** |
| Nummernkreis | Ja (gesetzlich) | Ja | Ja (intern) |
| Mahnfähig | Ja | Nein | **Nein** |
| Gutschriftfähig | Ja | Nein | **Nein** |
| Signatur | Nicht nötig | Optional | **Nicht nötig** |
| Compliance | Aufbewahrungspflichtig | Standard | **Standard** |
| Statusmodell | draft → sent → paid/void | draft → sent → accepted/rejected | **draft → sent → accepted/void** |

## Keine Migration erforderlich

Die DB-Tabelle `finance.proforma_invoices` muss separat angelegt werden. Die UI ist vorbereitet und graceful bei fehlender Tabelle.

### Nummernkreis / zentrale Sequence-Logik (FCL – expliziter Restfall)

Die UI/Navigation (P33) ist unabhängig von der **physischen** Tabelle lieferbar. Für **dieselbe End-to-End-Nummernkreislogik** wie bei Order/Mahnung/… fehlt jedoch weiterhin: Migration `finance.proforma_invoices`, Create-Flow mit `resolveFinanceDocumentNumber(…, 'proforma_invoice')` und Verifikation auf der Ziel-DB.  
**Nicht** als „Sequence-Phase für Proforma abgeschlossen“ kommunizieren, bis das erledigt ist. Detaillierte Abgrenzung: `docs/company/FCL_FINANCE_SEQUENCES_CLOSURE_VERIFICATION_PROFORMA.md` (FCL-04).
