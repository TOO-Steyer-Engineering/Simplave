# Finance Steering — Go-Live Runbook (Option A, produktionsnah)

**Bezug:** `finance_option_a_go_live_remote_abgleich.json`  
**Ziel:** Reihenfolge und Prüfpunkte für Rollout **ohne** Geheimnisse im Repository.

---

## 1. Reihenfolge für produktionsnahen Rollout

1. **Code-Release** auf bekannte Version (Tag/Commit) dokumentieren.
2. **Remote-Migrationsabgleich** (siehe `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` §2): Liste der angewendeten Migrationen mit lokalem `supabase/migrations` vergleichen.
3. **Fehlende Migrationen** über die reguläre Pipeline anwenden (`supabase db push` oder CI-Äquivalent) — nie nur Teilmenge ohne Abhängigkeiten.
4. **Env/Secrets** in der Zielumgebung setzen (siehe §3 unten; Werte **nicht** ins Repo).
5. **Deployment** der Anwendung mit gleichem Build wie getestet.
6. **Cron/Queue** aktivieren oder manuelle Ops-Fenster vereinbaren.
7. **Smoke-Tests** nach `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` / Smoke-Matrix in §6.
8. **Diagnostics** unter `/dashboard/settings/finance/steering-ops` mit `finance.manage` prüfen.

---

## 2. Prüfpunkte vor Migrationen

- [ ] Letzte **lokale** Migrationsdatei und letzte **remote** angewendete Version notiert.
- [ ] Keine bekannten **Timestamp-Duplikate** im Repo.
- [ ] Backup / Point-in-Time-Recovery der Datenbank für Production verfügbar (Betriebsstandard).
- [ ] Wartungsfenster oder Erwartung an kurze Locks kommuniziert (falls große Migrationen).
- [ ] Abhängige Nicht-Steering-Migrationen im selben Deploy-Batch berücksichtigt (318 Dateien gesamt).

---

## 3. Prüfpunkte nach Migrationen

- [ ] Applikation startet ohne Schema-Fehler in Logs.
- [ ] Steuerungsrelevante Tabellen vorhanden (z. B. `finance_steering_*`, Outbox, Workflow — nur Stichprobe, kein Blindvertrauen).
- [ ] RLS/Policies wie erwartet (keine 500er auf Finance-Steering-Seiten für berechtigte Nutzer).
- [ ] Optional: eine **Lesetransaktion** gegen kritische Views/Tabellen (Betrieb/SQL).

---

## 4. Queue-, Cron- und Delivery-Kontrollen

| Kontrolle | Aktion | Erwartetes Ergebnis |
|-----------|--------|---------------------|
| Outbox | Cron `POST .../external-delivery/outbox` **oder** manuell steering-ops „Process outbox“ | pending↓, sent↑ oder erklärbare stubbed/failed |
| Digest | Cron `POST .../external-delivery/digest` **oder** manuell „Run digest“ | Ledger-Verarbeitung laut A12a; keine doppelten Sends (send_log) |
| Auth | Header `Authorization: Bearer <CRON_SECRET>` wenn Secret in Prod gesetzt | 401 bei falschem Token |
| Heartbeat | Tabelle `finance_steering_a12a_job_heartbeat` | neue Zeilen nach Läufen |
| Mail | Testempfänger mit Profil-E-Mail + Opt-in | Zustellung oder erklärbares `missing_profile_email` / stubbed |

---

## 5. Smoke-Test-Reihenfolge (kurz)

Ausführliche Matrix: `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md` §4 und `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` (Smoke-Verweis).

Empfohlene Reihenfolge:

1. Finance Overview / Steering Seite laden (Saved Views / Presets falls genutzt).
2. Alerts / Watchlists sichtbar ohne Fehler (A9).
3. In-App-Notification + Attention Strip (A10/A11b).
4. Workflow-Aktion (acknowledge/assign) mit berechtigtem Nutzer.
5. Optional External: Outbox-Eintrag nach Signal + Worker-Lauf.
6. Diagnostics + Release-Readiness-Karte (A12d UI).

---

## 6. Rollback- / Fallback-Hinweise

- **Anwendung:** vorherigen Deployment-Revision zurückrollen (Plattform-spezifisch).
- **Datenbank:** Supabase/Postgres: im Allgemeinen **kein** garantierter Down-Migrationspfad für den gesamten Steering-Block; vorher **Backup** wiederherstellen bei kritischem Fehlverhalten — nicht auf automatische `down`-Skripte verlassen.
- **Betrieb:** Outbox auf `stubbed`/`failed` mit Diagnostics analysieren; „Requeue“ in steering-ops nur nach Ursachenfix (Resend, From, Profil-E-Mail).
- **Cron aus:** manuelle Verarbeitung über steering-ops als Fallback; Digest- und Mail-Backlog wächst — kommunizieren.

---

## 7. Zuständigkeiten und Checks (ohne private Geheimnisse)

| Rolle | Aufgabe |
|-------|---------|
| **Platform/DevOps** | Secrets in Secret-Store, Cron-Jobs, Deploy-Pipeline, DB-Backup |
| **DBA / Supabase-Admin** | Migrationsabgleich, ggf. `supabase migration list`, Schema-Review |
| **Finance-Produkt/Ops** | Freigabe Umfang E-Mail vs. nur In-App, Kommunikation Stub-Push |
| **Support** | Runbook `FINANCE_STEERING_A11C_OPS_RUNBOOK.md` für typische Fehlerbilder |

**Verbot:** Passwörter, API-Keys oder `CRON_SECRET`-Werte in Tickets/Doku mit Repo-Public-Scope — nur Platzhalternamen und Rotationsprozess.

---

## 8. Verweise

- `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`
- `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md`
- `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`
- `FINANCE_STEERING_A11C_OPS_RUNBOOK.md`
- `FINANCE_STEERING_A12A_OPERATIONS.md`
