# i18n Hardcode Remediation Batches

Batch-Plan zur Reduktion von Hardcoded-Strings (siehe `scripts/i18n_audit_hardcoded_strings.py`).

## Ziel

- Hardcoded UI-Strings auf null reduzieren (oder explizit ignorieren)
- Keys einführen und Literale durch `t('...')` ersetzen
- Keine Änderung an Business-Logik, Routes oder UI-Design

## Batches (Reihenfolge)

| ID | Titel | Scope |
|----|-------|-------|
| HC-BATCH-01 | TopBar + Sidebar + primary navigation labels | TopBar.tsx, TopBarLocaleSwitchClient.tsx, layout.tsx, routes.ts |
| HC-BATCH-02 | Common UI primitives (Buttons, Empty States, Tables) | src/components/**, gemeinsame Buttons/Labels |
| HC-BATCH-03 | Settings pages | src/app/(main)/settings/**, dashboard/settings/** |
| HC-BATCH-04 | Finance module | dashboard/finance/**, settings/modules/finance/** |
| HC-BATCH-05 | HR module | dashboard/hr/**, settings/modules/hr/** |
| HC-BATCH-06 | Projects + Planning + Self-Service | dashboard/projects/**, planning/**, self-service/**, settings/modules |
| HC-BATCH-07 | Company + Support + Auth | company/**, support/**, auth/** |

## Batch-Größe

- Ziel: 50–150 Findings pro Batch (oder 5–15 Dateien)
- Kleine PRs für bessere Reviewbarkeit

## Quality Gates pro Batch

```bash
python3 scripts/i18n_audit_all_keys.py
npm run lint
npm run build
python3 scripts/i18n_audit_hardcoded_strings.py
```

- i18n_audit_all_keys: Exit 0
- Keine Findings in den bearbeiteten Dateien des Batches

## Status

- **HC-BATCH-01**: ✅ Erledigt (common.language, TopBarLocaleSwitchClient aria-label)
