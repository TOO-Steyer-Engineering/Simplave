# Company Bank Legacy Field Removal – Cutover Completion (LGR)

Stand: Umsetzung der Spezifikation `company_bank_legacy_field_removal_cutover_v1.json`.

## Ziel

Legacy-Bankfelder als aktive Fachlogik vollständig aus App, UI und Produktivcode entfernt. Kanonische Firmenbanklogik läuft ausschließlich über `public.company_bank_accounts`. `/company/banking` ist die einzige Pflegefläche für Firmenbankkonten.

## Entscheidungen

| ID | Entscheidung |
|----|--------------|
| LGR-01 | Klassifikation: A/B-Treffer entfernt, C (Bootstrap) bleibt, D (Tests/Docs) angepasst. |
| LGR-02 | Profil: Kein Legacy-Fallback. Ohne Primärkonto nur leerer Zustand + Link zu `/company/banking`. |
| LGR-03 | Legal Entities: Bank-Inputs vollständig entfernt. Ersetzt durch `bankCentralHint` mit Verweis. |
| LGR-04 | Datenmodell: Spalten nicht gedroppt (Bootstrap-Migration liest sie). COMMENT deprecation gesetzt. |
| LGR-05 | Audit: Produktive Legacy-Nutzung = Exit 1. Enge Allowlist für Migrations/Docs. |
| LGR-06 | Tests: profile actions, legal entities, resolver ohne Legacy. |
| LGR-07 | Doku: Architecture, Dependency Audit, dieses Completion-Dokument. |
| LGR-08 | Abschlussprüfung: audit, test, build grün. |

## Betroffene Dateien

| Bereich | Dateien |
|---------|---------|
| Profile | `profile/actions.ts`, `CompanyProfileForm.tsx` |
| Legal Entities | `CompanyLegalEntitiesClient.tsx` |
| Entfernt | `profile-default-bank-summary.ts`, `profile-default-bank-summary.test.ts` |
| Migration | `20260324160000_company_bank_legacy_deprecate.sql` |
| Audit | `company-banking-dependency-grep.mjs` |
| Tests | `company-bank-legacy-cutover.test.ts`, `bank-context-locking.test.ts` |
| i18n | `company.legalEntities.fields.bankCentralHint` (ersetzt bankLegacyHint) |
| Docs | `COMPANY_BANKING_ARCHITECTURE.md`, `COMPANY_BANKING_DEPENDENCY_AUDIT.md` |

## Migrationsentscheidung

- **tenant_settings.bank_iban, bank_bic, bank_name:** Nicht gedroppt. Bootstrap-Migration `20260324121500` liest sie für einmaligen Copy. COMMENT deprecation gesetzt.
- **hr_core_legal_entities.bank_iban, bank_bic, bank_name:** Gleich. Bootstrap liest sie.
- **Grund für kein DROP:** Die idempotente Bootstrap-Migration muss bei neuen DB-Setups laufen; sie referenziert diese Spalten.

## Verbleibende erlaubte historische Referenzen

| Pfad | Begründung |
|------|------------|
| `supabase/migrations/20260324121500_company_bank_accounts.sql` | Bootstrap-Migration; einmaliger Copy. |
| `supabase/migrations/20260324160000_company_bank_legacy_deprecate.sql` | Deprecation-COMMENTs. |
| Docs (COMPANY_BANKING_*, dieses Dokument) | Beschreibende Referenz auf Legacy-Felder. |

## LGR-Block Status

| LGR | Titel | Status |
|-----|-------|--------|
| LGR-01 | Inventarisierung | ✅ |
| LGR-02 | Company Profile umstellen | ✅ |
| LGR-03 | Legal Entities befreien | ✅ |
| LGR-04 | Datenmodell-Cutover | ✅ |
| LGR-05 | Audit verschärfen | ✅ |
| LGR-06 | Tests umbauen | ✅ |
| LGR-07 | Doku bereinigen | ✅ |
| LGR-08 | Abschlussprüfung | ✅ |

## Audit-/Test-/Build-Ergebnisse

- **audit:company-banking:** OK (alle LGR-Checks bestanden)
- **npm run test:** OK (1487 passed)
- **npm run build:** OK
