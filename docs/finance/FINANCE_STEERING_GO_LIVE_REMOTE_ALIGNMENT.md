# Finance Steering — Go-Live Remote-Abgleich (Option A)

**Bezug:** `finance_option_a_go_live_remote_abgleich.json`  
**Scope:** Abgleich lokaler Repo-/Migrations-/Code-Abschluss (A1–A12d) mit **tatsächlicher** Remote-/Betriebsrealität — ohne neue Foundation.

**Stand lokales Repository (Messzeitpunkt: Erstellung dieses Dokuments):**

| Messgröße | Wert | Nachweis |
|-----------|------|----------|
| Anzahl `supabase/migrations/*.sql` | 318 | `ls supabase/migrations/*.sql \| wc -l` |
| Lexikografisch letzte Migrationsdatei | `20260503100000_finance_steering_a12c_channels.sql` | `sort` über Dateinamen |
| Doppelte Timestamp-Präfixe im Repo | nicht im Rahmen dieser Datei per SQL geprüft; CI/Review: `sort \| uniq -d` auf Präfixe empfohlen | manuell/automatisiert |

**Wichtig:** Ein **konkreter Remote-Migrationsstand** (welche Versionen auf der Produktions-DB angewendet sind) ist **nicht** aus dem Git-Repo ableitbar. Die folgenden Tabellen markieren daher klar **„lokal vorhanden“** vs. **„remote zu verifizieren“**.

---

## 1. Ist-/Soll-Abgleich: lokaler Abschluss vs. Remote-/Betriebsrealität

| Bereich | Soll (Ziel aus Code/Repo) | Ist lokal (Repo) | Ist remote (Betrieb) |
|---------|---------------------------|------------------|----------------------|
| Finance-Steering-Schema A8–A12c | Migrationen `20260410140000` … `20260503100000` (siehe §2) | Dateien vorhanden | **Offen:** gegen `supabase_migrations` / Supabase Dashboard abgleichen |
| Kanonische Loader/Queries | Ein Pfad pro Surface (keine zweite KPI-Wahrheit) | `src/lib/finance/*` | Verhalten = deployter Code-Stand; mit Git-Tag/Release abgleichen |
| Notifications/Workflow | A10/A11b/A12b, Guards A11c | Implementiert | Verhalten nur mit Service Role + echten Daten prüfbar |
| External Delivery | A11a/A12a/A12c Outbox/Digest | Implementiert | Erfordert Resend, Mail-From, Cron, ggf. Push-Stub |
| Regional/Currency | `RegionalFormattersProvider`, `formatCurrencyRegional`, … | Verpflichtend im UI-Pfad | Gleiche Abhängigkeit in Production-Build |

**Klassifikation der Aussagen:** „lokal vorhanden“ = **sicher geprüft** im Repo. „remote zu verifizieren“ = **offen / Betreiber-Nachweis** — keine erfundenen Produktionswerte in dieser Datei.

---

## 2. Migrationsstatus: lokal vs. remote

### 2.1 Migrations-Delta-Matrix (Vorlage)

| Migration (Präfix) | Datei (Steering-relevant) | Lokal im Repo | Remote angewendet? (ausfüllen) | Bemerkung |
|--------------------|---------------------------|---------------|----------------------------------|-----------|
| 20260410140000 | `finance_steering_saved_views.sql` | ja | **offen** | |
| 20260412100000 | `finance_steering_org_presets.sql` | ja | **offen** | |
| 20260415130000 | `finance_steering_a8_usage_governance.sql` | ja | **offen** | |
| 20260420120000 | `finance_steering_a9_watchlists.sql` | ja | **offen** | |
| 20260421120000 | `finance_steering_a10_notifications.sql` | ja | **offen** | |
| 20260422120000 | `finance_steering_a11a_external_delivery.sql` | ja | **offen** | |
| 20260422130000 | `finance_steering_a11b_workflow.sql` | ja | **offen** | |
| 20260502100000 | `finance_steering_a12a_delivery_jobs.sql` | ja | **offen** | |
| 20260502120000 | `finance_steering_a12b_workflow_audit_reassign.sql` | ja | **offen** | |
| 20260503100000 | `finance_steering_a12c_channels.sql` | ja | **offen** | Letzte **Steering**-Datei im aktuellen Stand |

**Nicht-Steering-Migrationen:** Zusätzlich existieren **andere** `*.sql`-Dateien vor/nach diesen Zeitstempeln (gesamt 318). Remote muss den **vollständigen** Verlauf tragen, nicht nur Steering.

### 2.2 Entscheidung Migration (laut JSON-Phase 1)

| Option | Bedingung |
|--------|-----------|
| **Keine neue Migration nötig** | Remote hat alle lokalen Dateien bis einschließlich `20260503100000_*` angewendet; kein Schema-Drift; A12d ohne DB-Änderung abgeschlossen |
| **Migration nötig** | Remote fehlt mindestens eine angewendete lokale Datei **oder** es gibt einen verbindlich beschriebenen Hotfix |
| **Blocker** | Doppelte Timestamps, divergierende manuelle DB-Änderungen ohne Migration, Remote „voraus“ ohne Repo-Spiegel |

**Aktuelle Einordnung (Repo-Sicht):** Nach A12d ist **keine zusätzliche Steering-Migration** im Repository angelegt; der Abgleich ist **primär betrieblicher** Natur, sofern Remote mit dem obigen Stand übereinstimmt.

### 2.3 Versionsrisiken

- **Timestamp-Kollisionen:** Neue Migrationen nur mit Format `YYYYMMDDHHMMSS_name.sql`, eindeutig **später** als `20260503100000`, nach Prüfung lokaler **und** remote letzter Version.
- **Reihenfolge:** Immer chronologisch anwenden; kein Cherry-Picking einzelner Steering-Dateien ohne vollständige Kette.

---

## 3. Env-, Secrets- und Provider-Voraussetzungen

| Key / Thema | Rolle Steering | Pflicht für Produktion (E-Mail live) | Optional / Stub | Nicht im Repo |
|-------------|----------------|--------------------------------------|-----------------|---------------|
| Supabase URL / Anon / Service Role | Server-Client, A10 an andere Nutzer, Enqueue, Diagnostics | ja (Service Role für genannte Pfade) | — | Secrets nur in Env/Secret-Store |
| `ERP_FINANCE_STEERING_MAIL_FROM` | A11a Sofortmail | ja | nein (ohne: Outbox stubbed) | ja |
| Resend (Konfiguration App) | Versand | ja | nein (ohne: stubbed) | API-Key nie committen |
| `CRON_SECRET` | Auth für `/api/finance/steering/external-delivery/*` | empfohlen Prod | lokal optional leer laut A12a-Doku | ja |
| `ERP_FINANCE_STEERING_PUSH_ENABLED` | Push-Pfad | nein für Go-Live Kern | Push bleibt Stub/Provider-offen | ja |
| `NEXT_PUBLIC_*` / App-URL | Links in Nachrichten | kontextabhängig | — | öffentliche Werte |

**Push:** Explizit **nicht** als echter Go-Live-Pflichtkanal; produktiv tatsächlich erforderlich nur, wenn Organisation Push gesondert freigibt (derzeit Stub).

---

## 4. Cron-, Queue- und Worker-Setup

| Komponente | Route / Funktion | Erwartung |
|------------|------------------|-----------|
| Outbox-Worker | `POST /api/finance/steering/external-delivery/outbox` | Regelmäßiger Cron mit `Authorization: Bearer <CRON_SECRET>` (wenn Secret gesetzt) |
| Digest | `POST /api/finance/steering/external-delivery/digest` | wie oben |
| Heartbeat | `finance_steering_a12a_job_heartbeat` | Schreibend durch Worker; Diagnostics lesend |
| Manuell | `/dashboard/settings/finance/steering-ops` | `finance.manage` + Service Role in Runtime |

**Ownership/Monitoring:** Plattform (Vercel Cron, k8s CronJob, externes Uptime) — **nicht** im Repo festgelegt; Betrieb muss Frequenz und Alarmierung definieren.

---

## 5. Delivery-, Notification- und Workflow-Betriebsstatus

| Pfad | Produktionsrelevant | Lokale Simulierbarkeit | Remote-Nachweis |
|------|---------------------|------------------------|-----------------|
| In-App Notifications | ja | teilweise (ohne echte Eskalationsempfänger begrenzt) | E2E mit Test-Tenant |
| Workflow Attention Strip | ja | UI-Tests / manuell | mit echten Rollen |
| External Outbox E-Mail | ja wenn Opt-in | nur mit Resend/From | Outbox-Zeilen + `sent`/`stubbed` |
| Digest-Ledger | ja wenn Nutzer Digest wählen | Cron + Mail | Ledger + `send_log` |
| Push | Stub | ja (sichtbar stubbed) | `push_provider_not_configured` / `push_delivery_stub_a12c` |
| Dismissed-Guard (A11c) | ja | mit Service Role + DB | keine zweite In-App bei dismissed Workflow |

---

## 6. Go-/No-Go-Matrix

| # | Kriterium | Go | No-Go |
|---|-----------|----|-------|
| G1 | Remote-DB hat alle lokalen Migrationen bis Repo-HEAD | ja | Remote fehlt Migration |
| G2 | Service Role in Production-Deployment gesetzt | ja | fehlt → A10/Enqueue/Diagnostics gebrochen |
| G3 | Resend + `ERP_FINANCE_STEERING_MAIL_FROM` wenn E-Mail live | ja | bewusst nur In-App → **Conditional** |
| G4 | `CRON_SECRET` + Cron-Jobs wenn Outbox/Digest automatisch | ja | nur manuell Ops möglich |
| G5 | Kein ungeklärter Schema-Drift (Steering-Tabellen) | ja | manuelle DB-Änderungen ohne Migration |
| G6 | Push nicht als echter Kanal freigegeben ohne Provider | Go ohne Push | Falscher Erwartungsdruck |

**Freigabe:** „Go“ = alle **für den gewählten Umfang** relevanten Zeilen erfüllt. „No-Go“ = mindestens ein harter Blocker (typisch G1/G2/G5).

---

## 7. Offene produktionsrelevante Restpunkte (priorisiert)

1. **Remote-Migrationsabgleich ausführen** und Matrix §2.1 ausfüllen (höchste Priorität).
2. **Cron-Betrieb** dokumentieren und aktivieren (Outbox/Digest).
3. **Push-Provider** — bewusst zurückgestellt; in Release-Notes kommunizieren.
4. **Monitoring** Heartbeat/Outbox `failed`/`stubbed` — Alarme optional, nicht im Repo.

---

## 8. Handlungsempfehlung (Freigabe / Blocker)

| Situation | Empfehlung |
|-----------|------------|
| Remote = lokal vollständig, G2+G3+G4 für gewünschten Mail-Umfang erfüllt | **Freigabe** Finance-Steering Go-Live im gewählten Umfang |
| Remote unklar oder Migration fehlt | **Blocker** bis Abgleich + `db push` / regulärer Deploy-Pipeline-Lauf |
| Mail/Cron bewusst nicht live | **Bedingt freigeben** — nur In-App/Workflow; Status `conditional_ready` kommunizieren |
| Schema-Drift | **Blocker** — Migration oder Korrekturpfad vor Livegang |

**Verknüpfte Artefakte:** `FINANCE_STEERING_GO_LIVE_RUNBOOK.md`, `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md`, `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`, `FINANCE_STEERING_A11C_OPS_RUNBOOK.md`.
