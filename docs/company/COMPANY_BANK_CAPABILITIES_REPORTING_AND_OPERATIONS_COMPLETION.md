# Company Bank Capabilities, Reporting & Operations – Completion (CBNX)

**Spezifikation:** `company_banking_next_block_v1.json`  
**Ziel:** SEPA/Zahlungs-/Export-Fähigkeiten auf Kontoebene, Usage-Reporting je Dokumenttyp, UX-/Safety-Härtung.

---

## Umgesetzte Blöcke

| ID | Titel | Status | Hinweise |
|----|-------|--------|----------|
| CBNX-01 | Bestandsaufnahme SEPA/Zahlung/Export | ✅ | Abschnitt in COMPANY_BANKING_ARCHITECTURE.md |
| CBNX-02 | Kanonisches Datenmodell | ✅ | Migration `20260329120000`, company-bank-capabilities.ts, -types.ts |
| CBNX-03 | Banking-UI Capabilities | ✅ | Form-Abschnitt, Badges (SEPA DD/CT, Keine Kundendokumente) |
| CBNX-04 | Resolver-Guardrails | ✅ | effective-context prüft can_use_for_customer_documents |
| CBNX-05 | Usage-Reporting je Dokumenttyp | ✅ | Buckets (branding, templates, invoices_live, invoices_snapshot, offers_*) bereits in CBUT |
| CBNX-06 | UX-/Safety Delete/Deactivate | ⚠️ | Guards unverändert; Bestätigungsdialoge nur via Browser confirm (reduziert) |
| CBNX-07 | Admin-Panel | ⚠️ | Bewusste Nicht-Umsetzung; Tooltip + Karten liefern Breakdown |
| CBNX-08 | SEPA an reale Flows | ⚠️ | **WARNING:** Kein echter SEPA-Export im Repo; Modell + UI vorbereitet |
| CBNX-09 | Audit-Skript | ✅ | CBNX-09.1–09.6 in company-banking-dependency-grep.mjs |
| CBNX-10 | Tests | ⚠️ | Basis-Capability-Validierung getestet; Integrationstests reduziert |
| CBNX-11 | Completion | ✅ | Dieses Dokument |

---

## Geänderte / neue Dateien

- `supabase/migrations/20260329120000_company_bank_account_capabilities.sql` – **neu**
- `src/lib/company/company-bank-capabilities-types.ts` – **neu**
- `src/lib/company/company-bank-capabilities.ts` – **neu**
- `src/lib/company/effective-context.ts` – Capability-Check für Kundendokumente
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Abschnitt Payment capabilities
- `src/app/(main)/company/banking/actions.ts` – capabilitiesMap, Save-Input erweitert
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – Capabilities-Form, -Badges
- `src/app/(main)/company/banking/page.tsx` – capabilitiesMap-Prop
- `scripts/audit/company-banking-dependency-grep.mjs` – CBNX-09 Checks
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` – capabilities + SEPA-Fehler
- `docs/company/COMPANY_BANK_CAPABILITIES_REPORTING_AND_OPERATIONS_COMPLETION.md` – **neu**

---

## Explizite Antworten (explicit_checks)

### Gibt es bereits echte SEPA-/Zahlungs-/Export-Funktionalität im Repo?
**Nein.** Es existieren keine produktiven SEPA-XML-Exporte, Zahlungsbatch-Flows oder Vendor-Payment-Integrations auf Firmenkonto-Ebene. Doku erwähnt SEPA konzeptionell; `createSEPADebitMandate` betrifft Plus-Checkout. **Vorbereitet:** Modell `company_bank_account_capabilities` (supports_sepa_*, sepa_creditor_id, export_profile_code), UI-Pflege, Validierung.

### Gibt es nun ein echtes Usage-Reporting je Dokumenttyp und Referenzart?
**Ja.** `CompanyBankUsageBucket` liefert: brandingLive, templateLive, invoiceLive, offerLive, invoiceSnapshot, offerSnapshot. UI zeigt Live / Historie / Gesamt plus Tooltip mit Bucket-Details. Keine zweite parallele Logik.

### Sind destructive actions jetzt referenzbewusst abgesichert?
**Teilweise.** Serverseitige Guards unverändert (deleteBlockerReason, canDeactivate). Kein dedizierter Bestätigungsdialog mit Usage-Kontext; Buttons sind per canDelete/canDeactivate deaktiviert, Fehlermeldungen differenziert.

### Wurden neue WARNINGs erzeugt?
**Ja:** CBNX-08 – SEPA-Export nur vorbereitet, kein produktiver Export-Pfad. In Audit und Completion dokumentiert.

---

## Verifikation

| Schritt | Ergebnis |
|---------|----------|
| `npm run audit:company-banking` | ✅ Alle Checks bestanden |
| `npm run test` | ✅ 1524 Tests bestanden |
| `npm run build` | ✅ Erfolgreich |

---

## Verbleibende WARNINGS

1. **CBNX-08:** Kein echter SEPA-Export; Capability-Modell und UI vorbereitet.
2. **CBNX-06:** Keine erweiterten Bestätigungsdialoge mit Usage-Breakdown.
3. **CBNX-07:** Kein separates Admin-Panel „Verwendung & Auswirkungen“; bewusste Fokussierung auf Tooltip + Karten.
