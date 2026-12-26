# Finance Steering — Delivery Go-Live: Lücken und Entscheidungen (Closure 02/13)

**Quelle:** `finance_projects_closure_02_of_13_steering_delivery_go_live.json` (DLV-02-04)  
**Abhängigkeit:** Closure 01/13 (RLS-Matrix-Audit) — **erledigt** laut `project_closure_overview` im JSON.

---

## Blocker (ohne diese kein **go_live_ready** für „Sofort-E-Mail + automatisierter Worker“)

1. **Remote-Migrationsabgleich** — Matrix in `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` §2.1: Remote-Spalten **offen** (nicht aus Repo ableitbar).  
2. **`CRON_SECRET` in Produktion** — wenn gesetzt, muss Caller Bearer mitsenden; wenn **nicht** gesetzt, Worker-Route ohne Auth-Schutz (lokal dokumentiert).  
3. **Service Role in Deploy-Env** — ohne erfolgreichen `createServiceRoleClient` in Prod: **A12d blocked** laut `assessFinanceSteeringA12dReleaseReadiness`.  
4. **Mail-Stack vollständig** — `ERP_FINANCE_STEERING_MAIL_FROM`, gültige Resend-Konfiguration, Tenant-Flag `finance_steering_external_email_allowed` laut Diagnostics — sonst **conditional_ready** / stubbed Pfade laut A11a.

---

## Required (vor produktionsnahem Abschluss des gewählten Scopes)

1. **Cron-Jobs** für `POST …/external-delivery/outbox` und `…/digest` laut `FINANCE_STEERING_GO_LIVE_RUNBOOK.md` §4 einrichten und dokumentieren.  
2. **steering-ops** einmal in **Staging/Prod** mit `finance.manage` durchklicken: Diagnostics laden, Release-Karte vs. `RELEASE_READINESS_REMOTE.md` G1–G4 abgleichen.  
3. **Heartbeat-Tabelle** `finance_steering_a12a_job_heartbeat` nach Migration in Ziel-DB verifizieren.  
4. **Outbox `last_error`**-Katalog mit `FINANCE_STEERING_A12D_OUTBOX_WORKER_LAST_ERRORS` in Runbook/Ops abstimmen.

---

## Later / bewusst ausgeschlossen

1. **Push-Provider** — `bewusst ausgeschlossen` für Kern-Go-Live laut `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` §3.  
2. **Vollständige E2E-Mail-Regression** — nach Kern-Cron; nicht Teil dieses Closure-Dokuments.

---

## Scope-Entscheidung (JSON-Pflicht)

| Option | Formulierung (sachlich) | Voraussetzung |
|--------|-------------------------|---------------|
| **A — Echter Mail-Go-Live** | Automatisierte/manuelle Outbox/Digest mit Versand | G1–G4 aus `RELEASE_READINESS_REMOTE.md` §2.3 remote erfüllt |
| **B — Bedingt (conditional_ready)** | In-App + Ops; Mail nur stubbed/fehlend bis Stack steht | C1–C2 aus §2.2 |
| **C — Engerer Done-Scope ohne externe Mail** | „Steering Delivery **Code + In-App + manuelle Ops** abgeschlossen; **externe E-Mail** nicht im Done-Claim“ | Schriftliche Freigabe C4 / Produktentscheid |

**Empfehlung dieses Closure-Blocks (ohne Betriebsdaten):** Bis Remote belegt ist, **Option B oder C** dokumentieren; **Option A** nicht behaupten.

---

## Listen (JSON `must_include_lists`)

### delivery_now_reliably_ready (repo-/lokal nachweisbar)

- HTTP-Routen `outbox/route.ts`, `digest/route.ts` mit beschriebenem **CRON_SECRET**-Muster und **Service Role**.  
- `processFinanceSteeringExternalDeliveryOutbox` inkl. **`recoverStuckProcessing`** und Tallies (s. `finance-steering-a11a-external-delivery.ts`).  
- `processFinanceSteeringA12aDigestDelivery` mit **`recoverClaims: true`** und Heartbeat (`digest/route.ts`).  
- `assessFinanceSteeringA12dReleaseReadiness` in `finance-steering-a12d-release-readiness.ts`.  
- steering-ops Page mit **finance.manage** + Diagnostics-Aufruf.  
- Go-Live-Dokus: `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`, `FINANCE_STEERING_GO_LIVE_RUNBOOK.md`, `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md`.

### delivery_still_blocked (remote/betrieblich oder Scope)

- Remote-Migrationsmatrix **unbefüllt**.  
- Prod-**CRON_SECRET** / Cron-Existenz **unbelegt**.  
- Prod-**Service Role** / Resend / Mail-From **unbelegt**.  
- **Voll-Mail-Go-Live** ohne obige Nachweise.

### delivery_required_follow_up_actions

1. Remote §2.1 Matrix ausfüllen.  
2. Cron + Secret + Monitoring.  
3. steering-ops in Zielumgebung verifizieren.  
4. Scope-Entscheidung A/B/C dokumentieren und kommunizieren.

### delivery_scope_recommendation

**Bis Betrieb G1–G4 belegt:** Scope **B (conditional_ready)** oder **C (engerer Done-Claim ohne externe Mail)**; **A** erst nach Nachweis.
