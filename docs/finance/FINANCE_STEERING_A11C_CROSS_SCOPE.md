# Finance Steering A11c — Cross-Scope Konsistenz (A9 → A11b)

**Status:** Abschlussprüfung und Hardening (kein neuer Funktionsblock)  
**Bezug:** `finance_steering_a11c_cross_scope_hardening_ops_release_readiness.json`

## 1. Geprüfte Kette

| Schicht | Artefakt | Kanonische Schlüssel |
|--------|----------|----------------------|
| A9 | `FinanceSteeringProactiveSignal` | `ruleId`, `actionHref`, `severity`, `bodyParams` |
| A10 | `FinanceSteeringNotificationPayloadV1` + Suppression | `ruleId`, `contextKey` = `financeSteeringNotificationContextKey(context, signal)`, `context`, `kind` |
| A11a | Outbox / Digest | dieselben `ruleId`, `contextKey`, `context`, `kind` wie A10-Payload |
| A11b | `finance_steering_workflow_items` | `(tenant_id, user_id, rule_id, context_key)` = A10-Payload-Felder für den Notification-Inhaber |

## 2. Ergebnis der Konsistenzprüfung

- **contextKey:** einheitlich aus `financeSteeringNotificationContextKey` (enthält `context`, `ruleId`, serialisierte `bodyParams`) — Outbox-Idempotenz und Digest-Dedupe nutzen dieselbe Logik (`ruleId` + `contextKey`).
- **Externe Zustellung:** nur nach erfolgreichem In-App-Insert; bei Suppression-Cooldown oder aktivem `dismiss_until` wird **kein** In-App-Eintrag erzeugt, damit entfällt die Outbox-Zeile (kein paralleler Trigger).
- **A11c-Ergänzung:** Ist für den Empfänger bereits ein A11b-Workflow mit Status **`dismissed`** vorhanden (gleiche `rule_id` + `context_key`), wird **keine** erneute A10-In-App-Delivery ausgeführt (Service-Role-Lesepfad). Ohne Service Role entfällt dieser Guard (siehe Runbook).

## 3. Bewusste Restpunkte / Drift

- **Digest-Versand:** Ledger wird befüllt; gebündelter Mail-Versand ohne angebundenen Cron/Worker (A11a-Doku).
- **Push:** Modellfeld vorhanden, Kanal nicht produktiv.
- **Performance:** Pro Empfänger/Signal wird bei vorhandener Service Role optional ein Workflow-Status gelesen; akzeptabel für kleine `finance.manage`-Gruppen.

## 4. Verweise

- Runbook: `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`
- Diagnostics-UI: `/dashboard/settings/finance/steering-ops` (`finance.manage`)
