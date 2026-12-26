# PROJECT_CLOSEOUT_POLISH_COMPLETION

**Stand:** Projektweites Abschluss-/Polish-Paket (PCP)

## Zielbild

Führe ein projektweites Abschluss- und Polish-Paket durch. Fokus: Cross-Modul-Audit, Doku bereinigen, Navigation / i18n / UI-Konsistenz finalisieren. Kein neuer großer Fachblock; nur Konsolidierung, Bereinigung und Qualitätsabschluss.

## Geprüfte Module

| Modul | Fokus | Maßnahmen |
|-------|-------|-----------|
| Company | Adressen/Locations, Legal Entities, Banking | font-extrabold → font-semibold (locations), UI-Consistency |
| Finance | Customers, Vendor Payments, Reporting | h2→h1 (customers), i18n noItemsEmpty (VPR Detail), financeVendorPaymentReporting i18n |
| Projects | Reports (Milestones, Status) | text-xl→text-2xl, p-6 entfernt (Doppel-Padding) |
| Personal (HR) | Role-Assign | text-xl→text-2xl (no-access view) |
| Settings | Bereits über Layout/Company gebündelt | — |

## Bereinigte Doku-Bereiche

- **Geprüft:** docs/company/ auf offensichtliche Dubletten und veraltete WARNINGs
- **Ergebnis:** WARNINGs in Completion-Docs sind bewusste Limits (z. B. VPCR, VPEL); keine blinde Löschung
- **Neue Doku:** PROJECT_CLOSEOUT_POLISH_COMPLETION.md (dieses Dokument)
- **Referenzprüfung:** Vor Entfernen von Dokumenten wurde auf aktive Referenzen geachtet; keine riskanten Löschaktionen

## Navigation / i18n / UI-Konsistenz

| Bereich | Maßnahme |
|---------|----------|
| Navigation | Bestehende nav.*-Keys genutzt; keine Strukturänderung |
| i18n | financeVendorPaymentRun.noItemsEmpty in allen 8 Sprachen (de, en, es, it, nl, ru, pl, fr) |
| i18n | financeVendorPaymentReporting vollständig in Reporting-Seite integriert |
| UI | h1 text-2xl font-semibold konsistent: customers, milestones, status, role-assign, locations |
| UI | ReportingKpiCard für einheitliche KPI-Karten |
| UI | Doppeltes p-6 bei Projekt-Reports entfernt |

## Bewusst offene WARNINGs

| ID | Thema | Begründung |
|----|-------|------------|
| PCP-NAV-01 | Doppeltes „Overview“ (Self-Service vs. Projekte) | Copy-Strategie: „Dashboard“ vs. „Projektübersicht“ – größer als Polish |
| PCP-NAV-02 | HR-Modul: nav.modules.personnel vs. nav.hr | Naming-Guideline erforderlich |
| PCP-NAV-03 | Finance Partners Hub minimal | Konzept/IA – kein Polish-Fix |
| PCP-DOC-01 | Viele Completion-Docs mit WARNINGs | Bewusst dokumentierte Limits, nicht veraltet |

## Verifikationsergebnisse

| Check | Ergebnis |
|-------|----------|
| npm run audit:company-banking | ✓ OK – alle Company-Banking-Checks bestanden |
| npm run audit:project-closeout-polish | ✓ OK – alle PCP-Checks bestanden |
| npm run test | ✓ OK – 1706 Tests bestanden |
| npm run build | ✓ OK – Next.js Production Build erfolgreich |

## Geänderte / neue Dateien (Übersicht)

- `src/app/(main)/dashboard/finance/customers/page.tsx` – h2→h1, text-2xl
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx` – noItemsEmpty i18n
- `src/app/(main)/dashboard/projects/reports/milestones/page.tsx` – text-2xl, p-6 entfernt
- `src/app/(main)/dashboard/projects/reports/status/page.tsx` – text-2xl, p-6 entfernt
- `src/app/(main)/company/locations/page.tsx` – font-extrabold → font-semibold
- `src/app/(main)/dashboard/hr/role-assign/page.tsx` – text-xl → text-2xl (no-access)
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – noItemsEmpty
- `src/components/company/ReportingKpiCard.tsx` – (bereits aus FBUX)
- `scripts/audit/project-closeout-polish.mjs` – neues Closeout-Audit
- `docs/company/PROJECT_CLOSEOUT_POLISH_COMPLETION.md` – dieses Dokument
