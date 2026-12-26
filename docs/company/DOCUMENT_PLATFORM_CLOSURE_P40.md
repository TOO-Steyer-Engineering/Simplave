# Document Platform Review and Closure (P40)

**Version:** 2026-03-10

## Build und Tests

| Prüfung | Ergebnis |
|---------|---------|
| Vitest | ✅ 312 Tests bestanden (22 Dateien) |
| Next.js Build | ✅ exit_code: 0 |
| Neue Routen | ✅ Alle im Build verifiziert |

## Konsolidierte Reifegrad-Matrix

| # | Typ | Modul | Reifegrad P30 | Reifegrad P40 | Änderung |
|---|-----|-------|:---:|:---:|---|
| 1 | Offer | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 2 | Invoice | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 3 | Order | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 4 | Credit Note | Finance | ✅ Produktiv | ✅ Produktiv | – |
| 5 | Dunning | Finance | ✅ Produktiv | ✅ Produktiv | +ActionBar, +Attachments |
| 6 | Delivery Note | Finance | ✅ Produktiv | ✅ Produktiv | +ActionBar, +Attachments |
| 7 | HR Contract | HR | ⚠️ Eingeschränkt | ✅ Produktiv | P31: Closure, P34: HR-Docs-Übersicht |
| 8 | HR Letter | HR | ⚠️ Eingeschränkt | ✅ Produktiv | P31: Closure, P34: HR-Docs-Übersicht |
| 9 | Proforma Invoice | Finance | ⏳ Library-ready | ✅ Produktiv | P32: Entscheidung, P33: Full Rollout |
| 10 | Project Document | Projects | ✅ Produktiv | ✅ Produktiv | P35: Upload-Route, Kategorien |
| 11 | Receipt | Finance | – | ⏳ Vorbereitet | P39: ChainType registriert |

**Zusammenfassung: 10 produktiv, 0 eingeschränkt, 0 library-ready, 1 vorbereitet**

## Neue und erweiterte Dateien seit P30

### Neue Seiten
- `src/app/(main)/dashboard/finance/finance-core-proforma-invoices/page.tsx`
- `src/app/(main)/dashboard/finance/finance-core-proforma-invoices/[proformaInvoiceId]/page.tsx`
- `src/app/(main)/dashboard/finance/finance-core-proforma-invoices/new/page.tsx`
- `src/app/(main)/dashboard/hr/hr-core-documents/page.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/docs/upload/route.ts`

### Neue Komponenten
- `src/components/company/DocumentActionBar.tsx`

### Erweiterte Dateien
- `src/lib/routes.ts` (+proformaInvoices, +hr.documents)
- `src/app/(main)/layout.tsx` (+Proforma Nav, +HR Documents Nav)
- `src/lib/company/document-lifecycle.ts` (+proforma_invoice, +receipt)
- `src/lib/company/document-chain.ts` (+proforma_invoice, +receipt)
- `src/lib/company/effective-context.ts` (+proforma_invoice_pdf, +receipt_pdf)
- `src/lib/company/document-signature.ts` (+proforma_invoice, +receipt)
- `src/components/company/DocumentMetaSummary.tsx` (+receipt)
- `src/components/company/DocumentStatusConsequences.tsx` (+receipt)
- `src/app/(main)/dashboard/finance/document-registry/page.tsx` (+Proforma, +KPI, +Compliance)
- `src/app/(main)/dashboard/finance/finance-core-dunning/[dunningId]/page.tsx` (+ActionBar, +Attachments)
- `src/app/(main)/dashboard/finance/finance-core-delivery-notes/[deliveryNoteId]/page.tsx` (+ActionBar, +Attachments)
- `src/app/(main)/dashboard/projects/[projectId]/docs/kategorien/page.tsx` (von Platzhalter zu funktional)

### Neue Tests (erweitert)
- `document-signature.test.ts` (+proforma_invoice)
- `document-kpi.test.ts` (+proforma_invoice)
- `document-action-permissions.test.ts` (+proforma_invoice compliance)

### Neue Dokumentation
- `docs/company/RESTRICTED_TYPES_CLOSURE_P31.md`
- `docs/company/LIBRARY_READY_RESOLUTION_P32.md`
- `docs/finance/PROFORMA_INVOICE_ROLLOUT_P33.md`
- `docs/company/HR_DOCUMENT_PRODUCTIZATION_P34.md`
- `docs/company/PROJECTS_DOCUMENT_DEEPENING_P35.md`
- `docs/company/SEARCH_REGISTRY_KPI_MATURITY_P36.md`
- `docs/company/APPROVAL_SIGNATURE_COMPLIANCE_EMBEDDING_P37.md`
- `docs/company/ATTACHMENT_EXTERNAL_DOCUMENT_EXPANSION_P38.md`
- `docs/company/NEXT_DOCUMENT_WAVE_PRIORITIZATION_P39.md`
- `docs/company/DOCUMENT_PLATFORM_CLOSURE_P40.md`

### i18n (alle 8 Sprachen)
- Nav-Keys: proformaInvoices, hrDocuments
- Namespaces: financeProformaInvoice, hrDocuments
- Registry: proformaInvoice, compliance, kpi.*
- Common: noAttachments
- ProjectDocs: documentsInCategory

## Restbacklog nach P40

| Thema | Priorität | Status |
|-------|-----------|--------|
| Receipt UI (List, Detail, Create) | Hoch | Vorbereitet (P39) |
| Receipt DB-Tabelle | Hoch | Noch nicht erstellt |
| Order/Credit Note/Dunning/Delivery Note PDF | Mittel | Template-Erstellung nötig |
| HR Template-basierter Erstellflow | Niedrig | Plattform bereit |
| E-Signatur-Anbieter | Niedrig | Strategie definiert (P27) |
| Timesheet PDF | Mittel | Nächste Welle (P39) |
| Project Report PDF | Mittel | Nächste Welle (P39) |
| Payslip | Niedrig | Nächste Welle (P39) |
| Retention-Automatik | Niedrig | Klassifikation bereit |
| Mehrstufige Freigabe | Niedrig | Einstufig funktioniert |
| Finalize Server-Actions | Mittel | DocumentActionBar vorbereitet |
| Versionierung (Projects) | Niedrig | Platzhalter |

## Abschlussvalidierung

- Alle 10 bestehenden Dokumenttypen sind produktiv
- 1 neuer Typ (Receipt) ist vorbereitet
- Keine eingeschränkten oder library-ready Typen mehr
- KPI, Compliance und Attachments sind in Registry und Detail-Seiten eingebettet
- Build und Tests sind grün
