# CI Smoke Runbook

## i18n DoD + lokale Befehle

CI erzwingt i18n Definition-of-Done (Hardcode=0, Key-Audit ok). Lokale Befehle:

```bash
npm run i18n:check    # i18n hardcode DoD + key audit
npm run ci:check      # i18n:check + lint + build
```

Oder einzeln:

```bash
mkdir -p tmp && python3 scripts/i18n_audit_hardcoded_strings.py --format json --out tmp/i18n_hardcode_report.json
python3 scripts/i18n_hardcode_dod_check.py
python3 scripts/i18n_audit_all_keys.py
npm run lint
npm run build
```

## Smoke Workflows – Unterschiede

| Workflow | Trigger | Art | Provisioning |
|----------|---------|-----|--------------|
| **smoke_all** | PR, push main | Read-only | Nein – keine setup/cleanup |
| **smoke_env_dispatch** | workflow_dispatch | Stateful | Ja – setup → export → rbac → projects → cleanup |

- **smoke_all**: Matrix nur read-only Smokes (export, rbac, projects). i18n Gates laufen vor den Smoke-Steps.
- **smoke_env_dispatch**: Vollständige Pipeline mit Tenant-Setup und Cleanup. Cleanup standardmäßig dry-run; reales Löschen nur mit `confirm_delete=DELETE`.

## Ziele
- Jede PR muss `smoke_export` bestehen, bevor ein Merge möglich ist.
- `smoke_rbac` läuft zusätzlich nightly (Monitoring) und kann optional ebenfalls als Required Check gesetzt werden.

## Workflows
- `smoke_export`: PR + push auf `main` + manuell.
- `smoke_rbac`: PR + push auf `main` + manuell + nightly schedule.

## Required Checks (GitHub Branch Protection)
1. Repository → Settings → Branches
2. Add branch protection rule
3. Branch name pattern: `main`
4. Aktivieren:
   - Require a pull request before merging
   - Require status checks to pass before merging
   - (Optional) Require branches to be up to date before merging
5. Required status checks auswählen:
   - `smoke_export / smoke_export`
   - (Optional) `smoke_rbac / smoke_rbac`
6. Save

## Secrets / CI Environment
In GitHub: Settings → Secrets and variables → Actions:
- `SMOKE_TENANT_ID`
- `SMOKE_REQUESTED_BY_USER_ID`
Optional je nach Smoke-Implementierung:
- `SMOKE_BASE_URL`
- `SMOKE_USER_EMAIL`
- `SMOKE_USER_PASSWORD`

## Lokal ausführen
```bash
npm ci
npm run lint
npm run build
npm run smoke:export
npm run smoke:rbac
```

## .env.local
Beispiel: `.env.local.example`

## Optional: Alerting bei Nightly Failures
- GitHub Notifications für Workflow failures aktivieren oder Slack/Email Notifications an den schedule-run hängen.

## Troubleshooting
- Wenn Required Checks nicht auswählbar sind: Workflow einmal auf `main` laufen lassen.
- `npm ci` Fehler: package-lock.json prüfen.
- Wenn Smoke Variablen fehlen: `.env.local` oder GitHub Secrets prüfen.
