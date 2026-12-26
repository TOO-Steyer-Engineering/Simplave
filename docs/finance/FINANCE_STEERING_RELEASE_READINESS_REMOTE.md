# Finance Steering — Release Readiness (Remote-/Betriebskriterien)

**Bezug:** `finance_option_a_go_live_remote_abgleich.json`  
**Zweck:** Tri-State **blocked / conditional_ready / go_live_ready** mit **echten** Remote-/Betriebskriterien, Nachweisen und Abweichung zum rein lokalen Abschluss (A12d).

---

## 1. Abgrenzung: UI vs. Remote-Readiness

| Mechanismus | Was es misst | Grenze |
|-------------|--------------|--------|
| **Steering-Ops Release-Karte** (`finance.steeringA12d.ops.*`) | Zur Laufzeit **dieser** App-Instanz: Service Role erreichbar, Diagnostics geladen, Mail-From, Resend, Tenant erlaubt externe E-Mail | **Kein** Ersatz für: Remote-DB-Migrationsliste, Cron-Aktivität in Prod, tatsächlichen Mail-Versand an externe Provider |
| **Dieses Dokument** | Kriterien + Nachweise, die **Betrieb** gegen Remote/Live füllen oder messen muss | Explizit getrennt von „nur lokal grün“ |

---

## 2. Tri-State mit Remote-/Betriebskriterien

### 2.1 `blocked`

| Kriterium | Bedeutung | Nachweis (lokal möglich / nur remote) |
|-----------|-----------|----------------------------------------|
| B1 | Mindestens eine **erforderliche** Migration fehlt auf Remote-DB gegenüber Repo | **Nur remote:** `supabase migration list` / Schema-Vergleich / Pipeline-Log |
| B2 | **Service Role** fehlt in Production-Env der App | **Remote:** Env-Review Deployment; **lokal simulierbar** durch absichtlich fehlende Variable |
| B3 | Kritischer **Schema-Drift** (manuelle Änderung ohne Migration) bricht Steering | **Remote:** SQL-Inspektion / Incident |
| B4 | Sicherheits- oder Compliance-Veto (organisatorisch) | Prozessnachweis (außerhalb Repo) |

**Einstufung blocked:** wenn **mindestens ein** harter Blocker aus B1–B4 vorliegt.

### 2.2 `conditional_ready`

| Kriterium | Bedeutung | Nachweis |
|-----------|-----------|----------|
| C1 | Migrationen vollständig; aber **E-Mail-Außenkanal** nicht voll konfiguriert (Resend/From/Tenant off) | Diagnostics stubbed; steering-ops zeigt conditional laut UI-Logik |
| C2 | **Cron** für Outbox/Digest nicht aktiv — nur manuelle Ops | **Remote:** Cron-Monitor leer; Heartbeat nur nach manuellen Klicks |
| C3 | **Push** absichtlich Stub — kein Geräteversand | Outbox `push_delivery_stub_a12c` / `push_provider_not_configured` |
| C4 | Produktiv „nur In-App/Workflow“ gewollt | Schriftliche Freigabe / Produktentscheid |

**Einstufung conditional_ready:** kein Blocker, aber mindestens ein **bewusst** akzeptierter oder technisch unvollständiger Außenkanal/Cron-Pfad.

### 2.3 `go_live_ready`

| Kriterium | Bedeutung | Nachweis |
|-----------|-----------|----------|
| G1 | Alle relevanten Migrationen **remote angewendet** | Abgleichmatrix in `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` ausgefüllt |
| G2 | Service Role gesetzt; Diagnostics auf Prod-Instanz ladbar | Screenshot/Log als `finance.manage` |
| G3 | Für **Sofort-E-Mail**: Resend gültig, `ERP_FINANCE_STEERING_MAIL_FROM` gesetzt, Tenant erlaubt externe E-Mail | erfolgreicher Testversand **oder** Outbox `sent` + Empfang |
| G4 | Cron mit `CRON_SECRET` für Outbox/Digest eingerichtet (wenn Automatisierung Teil der Freigabe) | Cron-Logs / Heartbeat-Zeilen in erwarteter Frequenz |

**Einstufung go_live_ready:** G1–G4 für den **freigegebenen** Umfang erfüllt; Push bleibt **außerhalb** dieser Definition, sofern nicht gesondert gefordert.

---

## 3. Abweichung: lokaler Abschluss (A12d) vs. Remote-Readiness

| Thema | Lokal (Repo / CI) | Remote (typische Lücke) |
|-------|-------------------|-------------------------|
| `tsc` / `lint` / `build` | grün in CI | Deploy-Image kann andere Env haben |
| Migrationsdateien | vollständig im Git | DB kann hinterherhinken |
| Release-Readiness UI | nutzt **Runtime-Env der angefragten Instanz** | Andere Region/Stage kann abweichen |
| Resend/Mail | Mock oder Staging-Key | Production-Domain/DKIM |
| Cron | oft nicht in Entwickler-Laptop | muss in Prod existieren |

**Fazit:** Lokaler technischer Abschluss **belegt Codequalität**, nicht automatisch **Produktions-Readiness**. Remote-Abgleich ist **obligatorisch** für Go-Live-Aussage.

---

## 4. Smoke-/Ops-/Delivery-Prüfmatrix (A-GOLIVE-05)

| # | Bereich | Eingangszustand | Aktion | Erwartet | Lokal sinnvoll | Nur remote/live |
|---|---------|-----------------|--------|----------|----------------|------------------|
| S1 | Saved Views / Presets | Finance-Zugang | Seite Steering öffnen, Preset wählen | Keine harten Fehler, URL/State konsistent | teils | ja (echte DB) |
| S2 | Alerts / Watchlists | Signale konfiguriert | Proactive Zone prüfen | Signale/Empty-States i18n ok | teils | ja |
| S3 | In-App Notifications | Trigger Signal | Notification erscheint | `hr_core_notifications` / UI | begrenzt | ja |
| S4 | Workflow-Actions | Eintrag offen | Ack / Assign | Statuswechsel + Audit | begrenzt | ja |
| S5 | External Outbox | Opt-in + Mail-Setup | Worker-Lauf | `sent` oder erklärbares stubbed/failed | mit Resend-Test | ja |
| S6 | Digest-Ledger | Digest-Nutzer + Ledger-Inhalt | Digest-Job | send_log idempotent | schwer lokal | ja |
| S7 | Diagnostics | `finance.manage` | steering-ops öffnen | Zähler/Stichproben plausibel | mit Service Role | ja |
| S8 | Release-Readiness UI | Env wie Prod | Karte lesen | Stimmt mit §2 nach manueller Prüfung überein | teils | ja |

**Kritische Fehlerbilder (Kurzinterpretation):**

| Symptom | Interpretation |
|---------|----------------|
| Outbox `stubbed` + `mail_provider_not_configured` | Resend-Konfiguration ungültig/fehlt |
| `missing_ERP_FINANCE_STEERING_MAIL_FROM` | Env nicht gesetzt |
| `missing_profile_email` | Empfängerprofil ohne E-Mail |
| Diagnostics leer | Service Role fehlt oder Laufzeitfehler |
| Doppelte Digest-Mails | send_log / Idempotenz verletzt — Incident |

**Nicht-Testbarkeit:** Vollständiger Produktionslasttest aller Signale ohne **echte** Finanzdaten/Last ist **nicht** behauptet; Matrix deckt **kritische Integrationspunkte** ab.

---

## 5. Management-Entscheidungsvorlage

| Entscheidung | Bedingung |
|--------------|-----------|
| **Jetzt freigeben** | `go_live_ready` nach §2.3 mit ausgefüllten Nachweisen |
| **Bedingt freigeben** | `conditional_ready`; dokumentierte Einschränkungen (kein Auto-Mail, kein Cron, Push Stub) akzeptiert |
| **Noch blockiert** | `blocked` nach §2.1; Migrations- oder Service-Role-Thema offen |

---

## 6. Verweise

- `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`
- `FINANCE_STEERING_GO_LIVE_RUNBOOK.md`
- `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`
- `src/lib/finance/finance-steering-a12d-release-readiness.ts` (UI-Tri-State-Logik)
