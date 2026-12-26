# Finance Steering A12d — Go-Live-Checkliste (A9–A12c)

**Zweck:** Pflicht vs. optional vor Livegang; Dev / Staging / Production.

## 1. Development

- [ ] Lokale Supabase oder Remote-Dev-DB: Steering-Migrationen aus `FINANCE_STEERING_A11C_OPS_RUNBOOK.md` §1.
- [ ] `.env.local`: Supabase URL/Keys; Service Role für Server-Aktionen verfügbar.
- [ ] `CRON_SECRET` optional leer (Cron-Routen lokal ohne Auth laut A12a-Doku).
- [ ] Smoke: Finance-Übersicht + Steering öffnen, Proactive Zone + Attention Strip ohne harte Fehler.
- [ ] Optional: E-Mail — `ERP_FINANCE_STEERING_MAIL_FROM` + Resend testen oder bewusst Stub akzeptieren.

## 2. Staging

- [ ] Alle Migrationen wie Production-Reihenfolge.
- [ ] `CRON_SECRET` setzen und einmal Outbox- und Digest-Route triggern (oder manuell steering-ops).
- [ ] Tenant-Flags: `finance_steering_external_email_allowed` / `finance_steering_external_push_allowed` bewusst gesetzt.
- [ ] Diagnostics (`/dashboard/settings/finance/steering-ops`): keine blockierende Konstellation für geplanten Umfang.
- [ ] Profil mit E-Mail für Empfänger, die externe Mail testen.

## 3. Production — Pflicht (Kern A9–A12c betriebsfähig)

- [ ] Migrationen vollständig auf Produktions-DB.
- [ ] Service Role in der deployed App konfiguriert.
- [ ] Für **aktiven E-Mail-Außenkanal**: Resend gültig, `ERP_FINANCE_STEERING_MAIL_FROM` gesetzt, Tenant erlaubt externe E-Mail.
- [ ] `CRON_SECRET` gesetzt; Cron/Worker für `POST .../external-delivery/outbox` und `.../digest` eingerichtet.
- [ ] Nach Rollout: steering-ops öffnen — Release-Status **go_live_ready**, sofern voller E-Mail-Go-Live gewünscht.

## 4. Production — Bekannte Degradationen (nicht „stumm“)

| Konfiguration | Verhalten |
|---------------|-----------|
| Resend/Mail-From fehlt | Outbox `stubbed` (Diagnostics) |
| `ERP_FINANCE_STEERING_PUSH_ENABLED` ≠ true | Push `push_provider_not_configured` |
| Push enabled, kein Provider | `push_delivery_stub_a12c` |
| Profil ohne E-Mail | `failed` / `missing_profile_email` |
| Tenant externe E-Mail aus | Kein Enqueue; In-App bleibt |

## 5. Smoke-Schritte (kurz)

1. Signal auslösen, das A10 triggert (je nach A9-Setup).
2. In-App-Meldung + ggf. Workflow-Aktion im Strip.
3. Bei Opt-in: Outbox-Zeile prüfen; Worker/Cron oder manuell „Process outbox“.
4. Digest-Nutzer: Ledger + Digest-Job, falls genutzt.

## 6. Known limitations (kein Blocker für Kern)

- Push kein produktiver Geräteversand ohne Folgeimplementierung.
- FX-/Währungslogik unverändert: gemischte Währungen nur nach bestehendem Vertrag darstellen, keine stillen Summen.
