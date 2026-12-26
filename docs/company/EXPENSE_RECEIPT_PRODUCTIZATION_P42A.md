# Expense Receipt Productization (P42a)

**Version:** 2026-03-13

## Ziel

Expense Receipt / Ausgabenbeleg als vollständig produktiven Dokumenttyp im bestehenden Easy_ERP-Dokumentstack umsetzen.

## Build und Tests

| Prüfung | Ergebnis |
|---------|---------|
| Vitest | ✅ 318 Tests bestanden (22 Dateien, +3 gegenüber P41) |
| Next.js Build | ✅ exit_code: 0 |
| Neue Routen | ✅ finance-core-expense-receipts, [expenseReceiptId], new |

## Fachliche Regeln

- **Expense Receipt = Interner Ausgabenbeleg** für Spesen, Material, Betriebsausgaben
- **Abgrenzung zu Receipt:** Receipt = eingehende Zahlungsbestätigung. Expense Receipt = ausgehende Ausgabenbestätigung
- **Abgrenzung zu Invoice:** Invoice = Forderungsbeleg. Expense Receipt = reiner Ausgabennachweis
- **Statusmodell:** `draft` → `submitted` → `approved` → `void`
- **Pflichtfelder:** expense_number, title, amount_minor, currency_code, expense_date, category, submitted_by
- **Kategorien:** travel, material, office, software, other
- **Signatur:** not_applicable
- **Compliance:** standard
- **Snapshot:** approved → Snapshot (neu in SNAPSHOT_REQUIRED_STAGES)
- **Attachments:** Kernbestandteil (DocumentAttachmentList integriert)

## Konsolidierte Reifegrad-Matrix

| # | Typ | Modul | Reifegrad P41 | Reifegrad P42a | Änderung |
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
| 11 | Receipt | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 12 | **Expense Receipt** | Finance | – | **✅ Produktiv** | **P42a: Full Rollout** |

**Zusammenfassung: 12 produktiv, 0 eingeschränkt, 0 library-ready, 1 vorbereitet (payment_confirmation)**

## Neue Dateien

### Migration
- `supabase/migrations/20260313111900_finance_expense_receipts.sql`

### Seiten
- `src/app/(main)/dashboard/finance/finance-core-expense-receipts/page.tsx` – List-Seite
- `src/app/(main)/dashboard/finance/finance-core-expense-receipts/[expenseReceiptId]/page.tsx` – Detail-Seite
- `src/app/(main)/dashboard/finance/finance-core-expense-receipts/new/page.tsx` – Create-Seite
- `src/app/(main)/dashboard/finance/finance-core-expense-receipts/new/actions.ts` – Server Actions (Create, Submit, Approve, Void)

## Erweiterte Dateien

| Datei | Änderung |
|-------|----------|
| `src/lib/company/document-lifecycle.ts` | +`expense_receipt` in ChainType, +`submitted`/`approved` in LifecycleStage, +`approved` in SNAPSHOT_REQUIRED |
| `src/lib/company/document-chain.ts` | +`expense_receipt` in CONSUMER_MAP |
| `src/lib/company/effective-context.ts` | +`expense_receipt_pdf` Consumer + Required Fields |
| `src/lib/company/document-signature.ts` | +`expense_receipt` → not_applicable |
| `src/lib/company/document-kpi.ts` | +`approved` in COMPLETED_STATUSES |
| `src/components/company/DocumentMetaSummary.tsx` | +`expense_receipt` Prop |
| `src/components/company/DocumentStatusConsequences.tsx` | +`expense_receipt` Prop |
| `src/lib/routes.ts` | +`expenseReceipts` Route |
| `src/app/(main)/layout.tsx` | +Expense Receipt Navigation |
| `src/app/(main)/dashboard/finance/document-registry/page.tsx` | +Expense Receipt Fetch/Filter |
| `src/lib/company/document-signature.test.ts` | +expense_receipt Test |
| `src/lib/company/document-kpi.test.ts` | +expense_receipt KPI-Test |
| `src/lib/permissions/document-action-permissions.test.ts` | +expense_receipt Compliance-Test |

## Shared Components Integration

| Komponente | Eingebunden in |
|------------|---------------|
| DocumentStatusBadge | List + Detail |
| DocumentMetaSummary | Detail |
| DocumentStatusConsequences | Detail |
| DocumentActionBar | Detail |
| DocumentAttachmentList | Detail (Kernbestandteil) |
| DocumentComplianceBadge | Registry |

## Status-Actions

| Action | Transition | Permission |
|--------|-----------|-----------|
| Create | → draft | finance.write |
| Submit | draft → submitted | finance.write |
| Approve | submitted → approved | finance.write |
| Void | draft/submitted → void | finance.write |

## i18n (alle 8 Sprachen)

| Sprache | Nav-Key | Registry-Typ | Namespace |
|---------|---------|-------------|-----------|
| de | ✅ Ausgabenbelege | ✅ Ausgabenbeleg | ✅ ~30 Keys |
| en | ✅ Expense Receipts | ✅ Expense Receipt | ✅ ~30 Keys |
| es | ✅ Comprobantes de gastos | ✅ Comprobante de gasto | ✅ ~30 Keys |
| fr | ✅ Justificatifs de dépenses | ✅ Justificatif de dépense | ✅ ~30 Keys |
| it | ✅ Giustificativi di spesa | ✅ Giustificativo di spesa | ✅ ~30 Keys |
| nl | ✅ Onkostendeclaraties | ✅ Onkostendeclaratie | ✅ ~30 Keys |
| pl | ✅ Rachunki wydatków | ✅ Rachunek wydatku | ✅ ~30 Keys |
| ru | ✅ Расходные документы | ✅ Расходный документ | ✅ ~30 Keys |

## Tests (3 neue + 1 Fix)

| Test | Datei | Ergebnis |
|------|-------|---------|
| `getSignatureConfig("expense_receipt")` → `not_applicable` | document-signature.test.ts | ✅ |
| `classifyDocumentCompliance("expense_receipt")` → `"standard"` | document-action-permissions.test.ts | ✅ |
| `computePlatformKPI([{ expense_receipt, draft: 1, submitted: 3, approved: 6 }])` | document-kpi.test.ts | ✅ |
| **Fix:** `approved` zu COMPLETED_STATUSES hinzugefügt | document-kpi.ts | ✅ |

## Bewusste Nicht-Ziele (P42a)

- Kein automatischer Erstattungs-Workflow
- Kein mehrstufiges Genehmigungsverfahren (einstufig: submitted → approved)
- Keine Payment Confirmation in P42a (→ P42b)
- Keine externe E-Signatur
- Keine Bankanbindung
- Attachment-Liste mit leerer Liste angebunden (Fetch aus Storage in späterer Phase)

## Nächste Schritte

| Phase | Inhalt |
|-------|--------|
| P42b | Payment Confirmation Productization (vorbereitet) |
| P43 | HR Template Authoring Gap |
| P44 | External E-Signature Decision |

## Abschlussvalidierung

- ✅ Expense Receipt ist über Navigation erreichbar
- ✅ Expense Receipt besitzt List-, Detail- und Create-Seite
- ✅ Expense Receipt kann erstellt, eingereicht, genehmigt, angezeigt und storniert werden
- ✅ Expense Receipt ist in zentraler Registry sichtbar
- ✅ Expense Receipt ist in KPI-/Typauflistungen korrekt enthalten
- ✅ Expense Receipt nutzt zentrale Shared Components konsistent
- ✅ Keine Placeholder-Ansicht im produktiven Pfad
- ✅ Keine Expense-Receipt-Hardcodes in UI
- ✅ Alle 8 Sprachen ergänzt
- ✅ Bestehende Dokumenttypen unverändert funktionsfähig
- ✅ 318 Tests grün
- ✅ Build erfolgreich (exit_code: 0)
- ✅ 12 produktive Dokumenttypen
