# Finance Steering — Delivery Go-Live Check-Matrix (Closure 02/13)

**Quelle:** `finance_projects_closure_02_of_13_steering_delivery_go_live.json` (DLV-02-02)  
**Registry:** `src/lib/finance/finance-steering-delivery-go-live-closure-scope.ts` (`FINANCE_STEERING_DELIVERY_GO_LIVE_CRITERIA`)

Spalten laut JSON: `criterion`, `area`, `code_or_doc_path`, `local_evidence`, `remote_evidence`, `current_state`, `status`, `risk`, `blocking`, `next_action`, `notes`

---

| criterion | area | code_or_doc_path | local_evidence | remote_evidence | current_state | status | risk | blocking | next_action | notes |
|-----------|------|------------------|----------------|-----------------|----------------|--------|------|----------|-------------|-------|
| Remote-Migrationsabgleich A8–A12c | migrations | `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` §2; `supabase/migrations/20260410140000` … `20260503100000_*` | Migrationen im Repo; Matrix-Vorlage mit „offen“ für Remote | Nicht im Workspace | Abgleich ausstehend | remote offen | hoch | ja | Betrieb: Remote-Spalten ausfüllen / `db push` | BLOCKER bis verifiziert |
| Outbox Betriebsmodell | outbox_digest_ops | `outbox/route.ts`; `finance-steering-a11a-external-delivery.ts` | POST, Service Role, `recoverStuckProcessing`, Heartbeat-Insert | Cron-URL/Schedule nicht im Repo | Codepfad fertig; Betrieb offen | nur lokal nachgewiesen | mittel | nein | Cron + Secret laut RUNBOOK | — |
| Digest Betriebsmodell | outbox_digest_ops | `digest/route.ts`; `finance-steering-a12a-digest-delivery.ts`; `finance-steering-a12a-job-heartbeat.ts` | POST, `recoverClaims: true`, Heartbeat | Cron nicht im Repo | Codepfad fertig; Betrieb offen | nur lokal nachgewiesen | mittel | nein | Wie Outbox | — |
| CRON_SECRET Auth | cron_auth | `outbox/route.ts` Zeilen 14–24; `digest/route.ts` Zeilen 14–24 | Wenn `CRON_SECRET` gesetzt → 401 bei falschem Token | Secret in Prod gesetzt? | Lokal optional leer laut Doku | remote offen | kritisch | ja | Secret setzen wenn autom. Jobs | Ohne Secret kein Prod-Schutz |
| Mail-From / Resend / Tenant-Flag | mail_provider | `GO_LIVE_REMOTE_ALIGNMENT.md` §3; `steering-ops/page.tsx`; `src/lib/mail/resend-provider.ts` | steering-ops prüft Env + Resend + Diagnostics-Feld tenant | Prod-Keys/DKIM | Konfiguration env-abhängig | remote offen | hoch | ja | G3 RELEASE_READINESS_REMOTE | Ohne Stack → stubbed |
| Service Role + Diagnostics UI | service_role_diagnostics | `steering-ops/page.tsx` | `finance.manage`; try/catch Service Role; Diagnostics-Load | Deploy muss Service Role Key haben | Runtime-abhängig | teilweise nachgewiesen | hoch | ja | G2 verifizieren | blocked wenn Service Role fehlt (A12d) |
| Heartbeat-Tabelle + Job-Stats | heartbeat_recovery | `20260502100000_finance_steering_a12a_delivery_jobs.sql`; `finance-steering-a12a-job-heartbeat.ts` | INSERT in `finance_steering_a12a_job_heartbeat` aus Routen | Prod-DB muss Tabelle haben | Schema lokal im Repo | remote offen | mittel | ja | Migration remote anwenden | Hängt mit B1 zusammen |
| Outbox retry / stuck / stub / fail | heartbeat_recovery | `finance-steering-a11a-external-delivery.ts` (Kommentar Zeile 232; `recoverStuckProcessing`) | Logik und Tallies im Code | Verhalten nur mit echter DB/Provider | Implementiert im Repo | nachgewiesen | mittel | nein | Ops: Logs/last_error beobachten | Mit A12D_OUTBOX_WORKER_LAST_ERRORS alignen |
| Tri-State UI A12d | tri_state_a12d | `finance-steering-a12d-release-readiness.ts`; `RELEASE_READINESS_REMOTE.md` §1–2 | Drei Levels aus Args implementiert | Remote-Kriterien G1–G4 separat | UI spiegelt Runtime, nicht Remote-DB | teilweise nachgewiesen | mittel | nein | Manuelles Abgleichen §1 RELEASE_READINESS | Konsistenz Doku↔Code gegeben |
| Push vs. Mail | push_abgrenzung | `GO_LIVE_REMOTE_ALIGNMENT.md` §3/§5; `a11a-external-delivery.ts` | Push stub Pfade dokumentiert/im Code | — | Push nicht Kern-Go-Live | bewusst ausgeschlossen | niedrig | nein | Kommunizieren | — |

---

**Hinweis:** `blocking` = **ja** bedeutet: für **go_live_ready** im Sinne von `RELEASE_READINESS_REMOTE.md` §2.3 **G1–G4** ist der Punkt ohne Remote-/Betriebsnachweis ein **harter** offener Schritt (nicht automatisch „blocked“ Tri-State der UI, sondern **Closure-Blocker**).
