# Finance Steering A10 — Notifications, Escalation & Action Routing

**Status:** Erster produktiver In-App-Scope (ohne E-Mail/Push)  
**Code:** `src/lib/finance/finance-steering-notification-*.ts`, `finance-steering-notification-delivery.ts`, `FinanceSteeringAttentionStrip.tsx`  
**Persistenz:** `hr_core_notifications` (source_type `FINANCE_STEERING_A10`, optional `payload`), `finance_steering_notification_suppression`

## 1. Domänenmodell (A10-01)

| Begriff | Bedeutung |
|--------|-----------|
| **Alert (A9)** | Ableitung aus kanonischen Steering-Quellen; nur UI in der Proactive Zone. |
| **Benachrichtigung (A10)** | Persistierter In-App-Eintrag für denselben Sachverhalt, mit Routing-Link und Traceability-Text. |
| **Art (kind)** | `info`, `reminder`, `escalation`, `action_required` — aus A9-Severity und Empfängerrolle abgeleitet. |
| **Watchlist (A9)** | Gespeicherter Query; keine automatische Notification. |

**Wann nur Alert, wann Notification:** Jeder aktive A9-Signalzustand *kann* bei Seitenaufruf (Finance-Übersicht oder Steering) zu In-App-Delivery führen, sofern Cooldown und Dismiss das zulassen. Die Proactive Zone bleibt die unmittelbare Erklärfläche; das Notification-Center / die Glocke übernimmt die länger sichtbare Spur.

## 2. Empfänger, Ownership, Routing (A10-02)

| Severity (A9) | Empfänger | Routing |
|---------------|-----------|---------|
| `critical` | Alle Nutzer mit `finance.manage` im Mandanten **plus** der auslösende Nutzer; **A12b:** wenn der Actor **kein** `finance.manage` hat, zusätzlich bis zu **fünf** Nutzer mit `finance.write` (deterministisch, begrenzt — keine tenantweite Streuung) | `actionHref` aus dem A9-Signal (Worklist, Steering, …) |
| `attention`, `info` | Nur der aktuell angemeldete Nutzer | dito, kanonische Pfade |

**Keine neuen Schatten-Workflows:** Links sind dieselben wie bei A9 (`Routes` / bestehende Listen).

## 3. Persistenz & Delivery (A10-03)

- **Persistent:** Zeilen in `hr_core_notifications` mit `payload` (JSON, Version 1: `ruleId`, `contextKey`, `context`, `kind`, i18n-Keys).
- **Suppression:** Tabelle `finance_steering_notification_suppression` pro `(tenant, user, rule_id, context_key)` mit `last_delivered_at`, optional `dismiss_until`.
- **Externe Kanäle:** **A11a** ergänzt E-Mail (Outbox, Digest-Ledger) mit Opt-in und Tenant-Kill-Switch; **Push** bleibt nicht produktiv — `docs/finance/FINANCE_STEERING_A11A_EXTERNAL_DELIVERY.md`.

Insert für andere Nutzer (Eskalation) erfolgt über **Service Role** ausschließlich serverseitig nach den obigen Regeln.

## 4. Eskalation, Wiederholung, Unterdrückung (A10-04)

| Severity | Cooldown (Stunden) |
|----------|---------------------|
| critical | 4 |
| attention | 24 |
| info | 168 (7 Tage) |

- **Dismiss** in der Attention-Strip: Notification wird archiviert (`is_archived`); `dismiss_until` = jetzt + 7 Tage blockiert erneute Delivery für dieselbe `(rule_id, context_key)` für diesen Nutzer.
- **Kein Spam:** Kombination aus Cooldown + Dismiss; keine Massenverteilung außer der definierten `finance.manage`-Gruppe bei `critical`.

## 5. UI (A10-05)

- Kompakte **Attention-Strip** unterhalb der A9-Proactive-Zone auf Finance-Übersicht und Steering (keine zweite Alert-Wand).
- **NotificationBell** zeigt weiter alle `hr_core_notifications` inkl. Finance-Einträge.

## 6. Währung & Regional

- Notification-Texte nutzen die **gleiche Server-i18n** wie A9; es werden **keine** neuen FX- oder KPI-Summen berechnet. Hinweise im Trust-String verweisen explizit auf „kein stilles FX“ / keine gemischten Gesamtsummen im Sinne des Steering-Vertrags.

## A10b — Benennung, Referenz-Abschluss und Hardening-Scope

**Klarstellung (Rename):** In externen Spezifikations- oder Handover-Dateien wurde der **Hardening-/Productization-Folgeblock nach A10** zeitweise fälschlich als **A9b** bezeichnet. Kanonisch ist **A10b** (Notifications, Eskalation, Attention-Strip, Delivery/Suppression). **A9b** bleibt ausschließlich **Alerts & Watchlists** (A9) vorbehalten — siehe `docs/finance/FINANCE_STEERING_A9_ALERTS.md`.

**Kanonisches Artefakt:** `docs/finance/finance_steering_a10b_notifications_escalation_hardening_productization.json` (`meta.id`: `finance_steering_a10b_notifications_escalation_hardening_productization`).

**Hardening (geplant/fortlaufend):** Validierung der A10-Pfade, UI-nahe Absicherung von `FinanceSteeringAttentionStrip`, Microcopy/Trust unter `finance.steeringA10.*`, Tests gegen Regressionen bei Payload, Cooldown und Empfängerlogik — ohne zweite Alert-Wahrheit und ohne E-Mail/Push.

**Folgeblöcke:** **A11a** und **A11b** setzen fachlich und nummerisch auf **A10 / A10b** auf, nicht auf einen veralteten „A9b“-Bezug für Notifications. **A11a** (externe E-Mail, Präferenzen, Digest-Ledger): `docs/finance/FINANCE_STEERING_A11A_EXTERNAL_DELIVERY.md`.

## A11c — Cross-Scope, Ops, Diagnostics

- Konsistenz A9→A11b, Runbook, kompakte Diagnostics für `finance.manage` (`/dashboard/settings/finance/steering-ops`): `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`, `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`, `FINANCE_STEERING_BASIC_SPEC.md` Abschnitt 23.

## Bewusst offen

- **Push** mit Kanalvertrag (E-Mail ist in A11a umgesetzt).
- Erweiterte Empfängerregeln (Controlling, PL, Org-Preset-Owner) als Konfiguration.
- Zentrale Job-Queue statt synchron beim Seitenaufruf (Skalierung).
