# Finance Steering — Delivery Go-Live Closure (Closure **02 von 13**)

**Audit-ID:** `easy_erp_finance_projects_closure_02_of_13_steering_delivery_go_live_v1`  
**Quelle:** `finance_projects_closure_02_of_13_steering_delivery_go_live.json`  
**Modus:** `audit_and_closure_prep` mit `no_unapproved_productive_changes` — **keine** ungenehmigten produktiven Änderungen; **Dokumentation + Registry** (DLV-02-03).  
**Abhängigkeit:** Closure **01/13** — RLS-/Policy-Matrix-Audit (**erledigt** laut JSON-`project_closure_overview`).

**Artefakte:**  
- `FINANCE_STEERING_DELIVERY_GO_LIVE_CHECK_MATRIX.md` (DLV-02-02)  
- `FINANCE_STEERING_DELIVERY_GO_LIVE_GAPS_AND_DECISIONS.md` (DLV-02-04)  
- `src/lib/finance/finance-steering-delivery-go-live-closure-scope.ts` (DLV-02-03)

**Einbezogene bestehende Doku (JSON `must_cover_paths`):**  
`FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`, `FINANCE_STEERING_GO_LIVE_RUNBOOK.md`, `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md` — **inhaltlich mit Codepfaden abgestimmt**, nicht blind kopiert.

---

## 1. Executive Summary

Der **Finance-Steering-Delivery-Strang** (A11a Outbox, A12a Digest/Heartbeat, A12d Release-Readiness-UI, steering-ops Diagnostics) ist im **Repository** **lokal nachweisbar** implementiert: API-Routen, Service-Role-Worker, **optional** `CRON_SECRET`, **Recovery-Flags** (`recoverStuckProcessing`, `recoverClaims`), **Heartbeat-Writes**, und die **Tri-State-Logik** `blocked` / `conditional_ready` / `go_live_ready` in `finance-steering-a12d-release-readiness.ts`.

Für einen **vollen** Go-Live mit **automatisiertem externen E-Mail-Versand** fehlen **weiterhin** die in `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md` §2.3 genannten **Remote-/Betriebsnachweise** (G1–G4), insbesondere **angewendete Migrationen auf der Ziel-DB**, **Cron**, **Secrets**, **Resend/Mail-From**, **Tenant-Governance**. Diese Lücken sind in `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` bereits als **„remote offen“** gekennzeichnet.

**Tri-State-Gesamturteil für den Scope „In-App + externe Sofort-Mail + Cron in Prod“:** ohne Remote-Nachweise **nicht** `go_live_ready`; realistisch **`remote offen` / `conditional_ready`** bis Betrieb die Matrix und Env schließt. **Push** bleibt laut bestehender Go-Live-Doku **bewusst außerhalb** des Kern-Mail-Scopes.

---

## 2. Bewertungslogik und Scope

| Regel | Anwendung |
|-------|-----------|
| Repo vs. Remote | **Lokal** = Dateien im Workspace; **Remote** = nur mit Betriebsnachweis — nicht erfunden. |
| Keine neue Architektur | Nur bestehende A11a/A12a/A12d-Pfade. |
| Tri-State | UI-Logik A12d **plus** Remote-Kriterien aus `RELEASE_READINESS_REMOTE.md` §2. |
| Push | **Abgrenzung** wie in `GO_LIVE_REMOTE_ALIGNMENT.md` §3/§5. |

**Scope-Frage (JSON):** „In-App + externe Mail“ — **externe Mail** erfordert G3; **In-App only** kann nach C4 dokumentiert enger gefasst werden (siehe **§6** und DLV-02-04).

---

## 3. Delivery-Kette Ende-zu-Ende

1. **Nutzer/Steering-UI** — In-App Notifications, Workflow, External-Prefs (`has_finance_role` Policies laut Migration A11a).  
2. **Enqueue** — Outbox-Einträge (A11a Lib).  
3. **Worker** — `POST /api/finance/steering/external-delivery/outbox` → `processFinanceSteeringExternalDeliveryOutbox` (Service Role, `recoverStuckProcessing`).  
4. **Digest** — `POST …/digest` → `processFinanceSteeringA12aDigestDelivery` (`recoverClaims`), **send_log**-Semantik laut A12a-Doku/Migration.  
5. **Heartbeat** — `financeSteeringA12aRecordJobHeartbeat` → Tabelle `finance_steering_a12a_job_heartbeat` (Migration `20260502100000_*`).  
6. **Ops** — `/dashboard/settings/finance/steering-ops` mit `finance.manage`, Diagnostics, A12d-Karte.  

**Bruchstelle:** Schritte 3–5 in **Produktion** ohne **Cron** + **Secret** + **DB-Schema** = nicht betriebsgeschlossen.

---

## 4. Go-Live-Check-Matrix

Vollständige Tabelle: **`FINANCE_STEERING_DELIVERY_GO_LIVE_CHECK_MATRIX.md`**.

---

## 5. Blocker und Betriebslücken

Siehe **`FINANCE_STEERING_DELIVERY_GO_LIVE_GAPS_AND_DECISIONS.md`** (Blocker / Required / Later).

Kurz: **Remote-Migrationen**, **CRON_SECRET/Prod**, **Service Role**, **Mail-Provider-Stack**, **Cron-Existenz**.

---

## 6. Scope-Entscheidung Mail / In-App / Push

| Kanal | Einordnung |
|-------|------------|
| **In-App / Workflow** | Repo-seitig angebunden; Remote wie üblich. |
| **Externe E-Mail** | **go_live_ready** nur mit G1–G4 (`RELEASE_READINESS_REMOTE.md`). |
| **Push** | **bewusst ausgeschlossen** aus Kern-Go-Live laut `GO_LIVE_REMOTE_ALIGNMENT.md`. |

**Engerer Done-Scope (JSON-Frage):** Formulierung möglich: *„A11a/A12a Delivery-**Code** und steering-ops **sind repo-fertig**; **automatisierte Produktions-E-Mail** ist **nicht** Teil des aktuellen Done-Claims.“* — siehe DLV-02-04 Option C.

---

## 7. Auswirkung auf die bisherigen Audits

| Audit | Update durch Closure 02 |
|-------|-------------------------|
| Ultra/Sharp „Delivery remote offen“ | **Konkretisiert** durch Check-Matrix + Kriterien-Registry; **Tri-State**-Regeln mit **Codezeilen** verknüpft. |
| Closure 01 RLS | Unverändert; Delivery-Outbox nutzt **Service Role** (separates Betriebsmodell, in RLS-01 dokumentiert). |
| Punkt **03/13** (Smoke) | Kann auf Matrix-**next_action** und Gaps-Liste aufbauen. |

---

## 8. Ehrliches Go-Live-Urteil für Steering Delivery

- **Repo-/Code-Pfad:** **stark** — Routen, Worker-Lib, Recovery, Heartbeat, A12d, Ops-UI **nachgewiesen**.  
- **Go-Live „voll externe Mail + automatisierter Betrieb“:** **nicht** ohne Remote-Nachweise behauptbar → **nicht** `go_live_ready` im Sinne von `RELEASE_READINESS_REMOTE.md` §2.3.  
- **Einordnung:** **`conditional_ready`** bis Mail/Cron/Remote geschlossen; alternativ **bewusst engerer Done-Scope** ohne externe Mail (DLV-02-04).

---

## Deep Checks (JSON) — Kurzbeleg

1. **Outbox/Digest + CRON_SECRET + Service Role + Recovery:** **Ja** — `outbox/route.ts`, `digest/route.ts`, `finance-steering-a11a-external-delivery.ts` (`recoverStuckProcessing`), Digest `recoverClaims: true`.  
2. **A12d vs. Remote-Dokus:** **Konsistent** — `RELEASE_READINESS_REMOTE.md` §1 stellt explizit Grenzen der UI vs. G1–G4; Code in `finance-steering-a12d-release-readiness.ts` spiegelt nur **Runtime-Args**, nicht Remote-DB.  
3. **steering-ops:** **Repo-UI**; **echte Betriebsentscheidungen** = Env + Rechte + erfolgreicher Service-Role-Call **remote** zu belegen.  
4. **Mail-Provider / From / Prefs:** **getrennt** in steering-ops (`ERP_FINANCE_STEERING_MAIL_FROM`, `ResendMailProvider`, Diagnostics `tenantExternalEmailAllowed`) und A11a Prefs-Tabelle — siehe Matrix.  
5. **Komfort vs. Kern:** Cron/Monitoring = **Betriebskomfort** aber für Auto-Worker **erforderlich**; Mail-Stack = **Kern** für externen Versand.

---

## Pflichtantworten (JSON `final_decision_requirements.must_answer`)

| Frage | Antwort |
|-------|---------|
| Kann der Strang für den **Zielscope** (voll externe Mail + Prod) als **go_live_ready** gelten? | **Nein**, solange **Remote-/Betriebsnachweise** (G1–G4) **fehlen**. |
| Welche Kriterien nur lokal / welche remote offen? | Siehe **Check-Matrix** Spalten `local_evidence` / `remote_evidence`. |
| Welche **Blocker**? | Remote-Migrationen unverifiziert; **CRON_SECRET** in Prod; **Service Role**; **Mail-Stack** — siehe DLV-02-04 Blocker. |
| Engerer Done-Scope ohne externe Mail? | **Ja** — sachlich in **§6** und DLV-02-04 **Option C** formuliert. |

---

## Listen (JSON `must_include_lists`)

Vollständig in **`FINANCE_STEERING_DELIVERY_GO_LIVE_GAPS_AND_DECISIONS.md`**:  
`delivery_now_reliably_ready`, `delivery_still_blocked`, `delivery_required_follow_up_actions`, `delivery_scope_recommendation`.

---

*Ende Hauptdokument DLV-02-01.*
