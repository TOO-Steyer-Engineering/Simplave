# Finance + Projects — RLS-/Policy-Lücken und Fixliste (Closure 01/13)

**Quelle:** `finance_projects_closure_01_of_13_rls_policy_matrix.json` (RLS-04)  
**Trennung:** blocker · required · later

---

## Blocker (für „Matrix geschlossen“ / Done-Claim in Rechte-Dimension)

1. **Vollständige Surface-Abdeckung** — Es sind **nicht** alle `page.tsx` unter `dashboard/finance` (82) und `dashboard/projects` (55) in `FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md` zeilenweise erfasst. Ohne Vervollständigung bleibt die Matrix **lückenhaft**.  
2. **Open Items / AR-Basistabellen** — Server-Guard `requireFinanceRead` ist belegt; **CREATE POLICY**-Zuordnung pro vom `open-items-service` genutzter Tabelle fehlt in dieser Auslieferung.  
3. **Export-`route.ts`-Fläche** — Nur **Invoice PDF** stichprobenartig; übrige **15** Finance-`route.ts` (s. Route-Inventar) ohne gleiche Nachweistiefe.

---

## Required (vor produktiver Abschlussreife in Rechte-/RLS-Dimension)

1. Pro fehlender Matrix-Zeile: **Page öffnen** → `server_guard` notieren → primäre **Loader/Services** → **Tabellen** aus Code lesen → passende **Migration(s)** mit `CREATE POLICY` verlinken.  
2. **Client-only Reports** (`ReportsClient`): Datenpfad und effektive Guards dokumentieren.  
3. **BvA / Forecast-Read-Models:** Tabellenliste aus Lib extrahieren und Policies zuordnen.  
4. **Vendor Payment Runs / Dunning / Credit Notes** — gleiches Verfahren wie Open Items.  
5. **hr_core_notifications** Payload (A10): Leserechte/Archiv — Policy-Kontext neben Steering-Suppression prüfen.

---

## Later (nach Kern-Closure)

1. Zentrale **Maschinenlesbare** Matrix (z. B. CSV aus Registry) für CI-Drift-Checks.  
2. **Pen-Test** oder automatisierte RLS-Regression (Supabase-Policy-Tests) über Stichproben hinaus.

---

## Listen (JSON `final_decision_requirements.must_include_lists`)

### rls_dimension_now_reliably_covered

- **Steering-Tabellen** mit in diesem Audit zitierten Policies: `finance_steering_saved_views`, `finance_steering_org_presets`, `finance_steering_usage_rollups`, `finance_steering_watchlists`, `finance_steering_notification_suppression`, `finance_steering_external_delivery_preferences`, `finance_steering_workflow_items`, `finance_steering_workflow_audit` (jeweils Migration `202604*` / `20260502100000` wo zutreffend).  
- **Outbox/Digest** Betriebsmodell: RLS auf Outbox **ohne** authenticated policies + **Service Role** + **CRON_SECRET** in `outbox/route.ts` / `digest/route.ts` **repo-nachgewiesen**.  
- **Projekt-Finance Read (FPTRM1):** `finance_invoices_select_project_scope`, `finance_invoice_project_approvals_select_project_membership` + Funktion `projects_core_can_read()` **repo-nachgewiesen**.  
- **steering-ops:** `finance.manage` + Service Role **repo-nachgewiesen**.

### rls_dimension_still_open

- Alle Finance/Projects-Surfaces **ohne** Zeile in `FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md`.  
- **Open Items** / **Payments** / **AP**: Guard ja, **Policy-Zitate** in dieser Matrix nein.  
- **Documents/Viewer**-Pfad.  
- **ReportsClient**-interne Queries.

### critical_surface_gaps

- **Outbox/Digest API** ohne gesetztes `CRON_SECRET` in Umgebung (lokal simulierbar) — **Betriebsrisiko**, nicht RLS-Repo-Lücke.  
- **export.pdf**: nur **Login** + **RLS**, kein expliziter `requireFinanceRead` in der Route — konsistent, wenn RLS vollständig; sonst **mittel**.

### required_follow_up_actions

1. Matrix-Tabelle **vervollständigen** (Closure-Folge oder Ticket-Bündel).  
2. **Policy-Querverweise** für Open Items, Payments, BvA, Reports.  
3. **Alle Export-Routen** auf Auth-Muster prüfen (Session vs. zusätzlicher Permission-Check).

---

## Pflichtantworten (JSON `final_decision_requirements.must_answer`)

| Frage | Antwort |
|-------|---------|
| Ist die fehlende RLS-/Policy-Matrix für **kritische** Surfaces **geschlossen**? | **Nein** — Kern (Steering-Tabellen, FPTRM1, Delivery-Pattern, Teilmenge Pages) ist **dokumentiert**; **Gesamtfläche** nicht. |
| Welche Buckets bleiben **gelb**? | **Alle** in der Rechte-/RLS-Dimension, solange die Matrix nicht vollständig ist; **Commercials/FPTRM1** und **Steering-Policy-Block** sind **am weitesten** nachgewiesen. |
| Welche Surfaces **kritisch offen**? | Unvollständige Matrix; **ReportsClient**; **Documents**; **restliche Export-Routen**. |
| Folgearbeiten für produktive Abschlussreife? | Siehe **Required** und **Blocker** oben. |
