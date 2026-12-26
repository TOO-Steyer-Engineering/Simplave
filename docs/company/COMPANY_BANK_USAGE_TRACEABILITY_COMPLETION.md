# Company Bank Usage Traceability – Completion (CBUT)

**Spezifikation:** `company_bank_usage_traceability_snapshot_split_v1.json`  
**Ziel:** WARNING M7 beseitigen – Trennung live vs snapshot für Firmenkonto-Verwendungen.

---

## Umgesetzte CBUT-Blöcke

| ID | Titel | Status |
|----|-------|--------|
| CBUT-01 | Kanonisches Usage-Typmodell einführen | ✅ |
| CBUT-02 | Usage-Resolver fachlich splitten | ✅ |
| CBUT-03 | Operationale Guards auf Klassifikation ausrichten | ✅ |
| CBUT-04 | Banking-UI um Referenzsplit erweitern | ✅ |
| CBUT-05 | Usage-Details panel oder Drawer | ✅ (Tooltip/Bucket-Anzeige) |
| CBUT-06 | Drop-Readiness und Usage zusammenführen | ✅ |
| CBUT-07 | Audit-Regeln verschärfen | ✅ |
| CBUT-08 | Tests für Trennung live vs snapshot | ✅ |
| CBUT-09 | Dokumentation und Completion | ✅ |
| CBUT-10 | Abschlussprüfung | ausstehend (siehe Verifikation) |

---

## Geänderte / neue Dateien

- `src/lib/company/company-bank-account-types.ts` – Typmodell, Helper
- `src/lib/company/company-bank-usage.ts` – **neu**, Usage-Resolver live vs snapshot
- `src/lib/company/company-bank-guards.ts` – Keys: `referencedCannotDeleteLive`, `referencedCannotDeleteSnapshot`, `referencedCannotDeleteMixed`
- `src/app/(main)/company/banking/actions.ts` – Nutzt `getUsageTraceabilityForAccounts`, `deleteBlockerReason`
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – UI: Live / Historie / Gesamt, Bucket-Tooltip
- `scripts/audit/company-banking-dependency-grep.mjs` – CBUT-Checks
- `src/lib/company/__tests__/company-bank-usage-traceability.test.ts` – **neu**
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` – i18n-Keys
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Abschnitt Usage Traceability
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` – Abschnitt N, M7 auf OK
- `docs/company/COMPANY_BANK_USAGE_TRACEABILITY_COMPLETION.md` – **neu** (diese Datei)

---

## Entscheidungen

- **Live:** Branding, Templates, Invoices `status='draft'`, Offers `status IN ('draft','request')` über `bank_account_id`.
- **Snapshot:** Invoices/Offers mit `company_snapshot NOT NULL`, Status nicht live; Filter auf `company_snapshot.bank.id === accountId`.
- **Unresolvable Snapshot References:** Keine; Invoices und Offers speichern `company_snapshot.bank.id` zuverlässig.
- **Usage-Details:** Kein separates Panel; Bucket-Aufschlüsselung per Tooltip in Karten/Tabelle (leichtgewichtig).
- **Guards:** Löschen blockiert bei jeder Verwendung; `deleteBlockerReason` liefert live_only / snapshot_only / mixed / primary für UI-Feedback.

---

## Verifikation

| Schritt | Kommando | Erwartung |
|---------|----------|-----------|
| Audit | `npm run audit:company-banking` | Exit 0 |
| Tests | `npm run test` | Alle grün |
| Build | `npm run build` | Erfolgreich |

---

## Verbleibende WARNINGS

- Keine aus CBUT-Kontext.
- M7 in `COMPANY_BANKING_DEPENDENCY_AUDIT.md` ist auf **OK** gesetzt.

---

## Nächster Schritt nach CBUT

CBUT-10 Abschlussprüfung ausführen: `npm run audit:company-banking`, `npm run test`, `npm run build` – alle drei erfolgreich.
