# Company Bank Legacy Decommission – Guardrails Completion (LGD)

Stand: Umsetzung der Spezifikation `company_bank_legacy_decommission_guardrails_v1.json`.

## Ziel

Legacy-Bankdaten (`tenant_settings.bank_*`, Legal-Entity-Bankfelder) von der operativen Nutzung trennen. **company_bank_accounts** bleibt einzige operative Quelle für Firmenbankverbindungen.

## Entscheidungen

| ID | Entscheidung |
|----|--------------|
| LGD-01 | `getCompanyDefaults` nutzt ausschließlich `getPrimaryCompanyBankAccount`; kein Legacy-Fallback aus `tenant_settings.bank_*` für operative Bank. |
| LGD-02 | Profil: Legacy-Fallback nur für UI-Anzeige mit `isLegacyFallback` und Amber-Hinweis. Legal Entities: `bankLegacyHint` über Bankfeldern. |
| LGD-03 | Code-Kommentare in `effective-context.ts` und `snapshot.ts` dokumentieren, dass Legacy-Felder keine operative Resolver-Quelle sind. |
| LGD-04 | Audit-Script prüft: defaults kein `tenant_settings.bank_*` für operative Bank; Resolver keine `legal_entity.bank_*`; Exit-Code 1 bei Verstoß. |
| LGD-05 | Docs: COMPANY_BANKING_ARCHITECTURE, COMPANY_BANKING_DEPENDENCY_AUDIT, dieses Completion-Dokument. |
| LGD-06 | Vitest-Tests: Dokumentresolver nutzt weder `tenant_settings.bank_*` noch Legal-Entity-Bank als operative Quelle; Profil bevorzugt kanonisches Konto. |
| LGD-07 | Abschlussprüfung: `npm run audit:company-banking`, `npm run test`, `npm run build`. |

## Betroffene Dateien

| Bereich | Dateien |
|--------|---------|
| Defaults | `src/lib/company/defaults.ts` |
| Effective Context | `src/lib/company/effective-context.ts` |
| Snapshot | `src/lib/company/snapshot.ts` |
| Profil | `src/lib/company/profile-default-bank-summary.ts`, `CompanyProfileForm.tsx` |
| Legal Entities | `CompanyLegalEntitiesClient.tsx` |
| Audit | `scripts/audit/company-banking-dependency-grep.mjs` |
| Tests | `profile-default-bank-summary.test.ts`, `bank-context-locking.test.ts` |
| i18n | `company.profile.defaults.bank.legacyFallback`, `company.legalEntities.fields.bankLegacyHint` (de, en, es, fr, it, nl, pl, ru) |
| Docs | `COMPANY_BANKING_ARCHITECTURE.md`, `COMPANY_BANKING_DEPENDENCY_AUDIT.md` |

## Erlaubte Ausnahmen

| Ausnahme | Pfad | Begründung |
|----------|------|------------|
| Profil-Fallback | `buildProfileDefaultBankSummary` in `profile-default-bank-summary.ts` | Read-only Legacy-Darstellung für UI, explizit mit `isLegacyFallback` markiert. |
| Bootstrap-Migration | `20260324121500_company_bank_accounts.sql` | Einmalige Migrationshilfe tenant_settings → company_bank_accounts. |
| Legal-Entities-UI | `hr_core_legal_entities.bank_*` in CompanyLegalEntitiesClient | Bootstrap-Eingabe, klar mit `bankLegacyHint` gekennzeichnet. |

## Verbleibende WARNINGS

| # | Datei | Grund | Nächster Schritt |
|---|-------|-------|------------------|
| C3 | `CompanyLegalEntitiesClient.tsx` | Bankfelder weiter sichtbar als Legacy/Bootstrap-Quelle | Spätere echte Datenmigration; bis dahin read-only mit Hinweis. |

## LGD-Block Status

| LGD | Titel | Status |
|-----|-------|--------|
| LGD-01 | Legacy-Nutzung entkoppeln | ✅ |
| LGD-02 | UI-Klarstellung Profile/Legal Entities | ✅ |
| LGD-03 | Resolver-/Context-Guardrails | ✅ |
| LGD-04 | Audit-Regeln verschärfen | ✅ |
| LGD-05 | Docs vervollständigen | ✅ |
| LGD-06 | Tests Legacy-Decommission | ✅ |
| LGD-07 | Abschlussprüfung | ✅ |

## Audit-/Test-/Build-Ergebnisse

- **audit:company-banking:** OK (alle LGD-Checks bestanden)
- **npm run test:** OK (1486 passed)
- **npm run build:** OK

## Hinweis zur Datenmigration

Spätere echte Datenmigrationen zwischen Legacy-Feldern und `company_bank_accounts` sind ein separates Folgepaket. Keine heimlichen Kopien in normalen UI-Save-Flows.
