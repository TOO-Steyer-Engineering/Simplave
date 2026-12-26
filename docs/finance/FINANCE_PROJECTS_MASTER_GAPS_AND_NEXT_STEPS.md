# Finance + Projects — echte Restpunkte (vor ehrlichem Gesamtabschluss)

**Bezug:** `finance_projects_master_completion_audit.json` (MPA-04)  
**Abgrenzung:** Nur Lücken mit Repo-Nachweis oder klar benannter Betriebslücke; keine Produkt-Roadmap.

---

## Blocker (vor produktionsnaher Freigabe des Gesamtblocks zu klären)

1. **Remote-/Betriebsabgleich Finance-Delivery**  
   - **Evidence:** `docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`, `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md`  
   - **Lücke:** Migrationsliste remote, Cron für Outbox/Digest, Resend/Mail-From — ohne diese kein belastbares „go_live_ready“ für den Steering-Delivery-Strang.

2. **RLS-/Permission-Gesamtnachweis**  
   - **Evidence:** Actions nutzen `requirePermission` / Seiten `requireProjectsRead`; Policies liegen in `supabase/migrations/*.sql` (gesamt **318** Dateien).  
   - **Lücke:** Kein in diesem Audit durchgeführtes vollständiges Matrix-Mapping „Surface → Policy → Rolle“ für alle Finance/Projects-Tabellen.

---

## Required (für „abgeschlossen“ im Sinne des JSON, ohne Blocker-Charakter)

1. **Altlast `page 2.tsx`** unter `…/work/abnahmen/`  
   - **Evidence:** zwei Dateien im selben Ordner (`page.tsx`, `page 2.tsx`).  
   - **Aktion:** Inhalt vergleichen, Duplikat entfernen oder umbenennen (außerhalb dieses Audit-Modus „nur Analyse“ — hier als **erforderliche** Bereinigung für Integrität dokumentiert).

2. **Konsolidierte Smoke-Matrix für Finance+Projects (Betrieb)**  
   - **Evidence:** Steering-Go-Live-Dokus decken Steering ab; Projects-Commercials haben keine gleichwertige Ops-Smoke-Doku im selben Bundle.  
   - **Aktion:** Mindestkatalog aus JSON Phase-4 für Projects-Commercials (Read-Model, Forecast-Karte, Freigaben) in Runbook ergänzen — **Pflicht für Gesamtblock**, wenn ein einheitlicher Go-Live-Anspruch besteht.

3. **Regionalformatierung auf allen monetären Finance-Oberflächen**  
   - **Evidence:** `grep` zeigt `formatCurrencyRegional` in `dashboard/finance` nur in wenigen `*.tsx`-Dateien; viele Beträge laufen über Lib-Server-Komponenten oder Client-Hooks nicht in diesem Suchraum.  
   - **Aktion:** Stichproben-Audit pro Hauptseite (nicht im Master-Audit Zeile für Zeile geführt).

---

## Later / optional (bewusster Ausbau oder Nice-to-have)

1. **Push-Provider (A12c)** — Stub, Doku markiert; kein Blocker für Kern Go-Live wenn organisatorisch ausgeschlossen.  
2. **E2E-Tests** — Kein durchgängiger Playwright/Cypress-Katalog für Finance+Projects im Audit-Umfang sichtbar gemacht; später für Regression.  
3. **Weitere Project-Reports** — Viele Seiten unter `projects/reports/*`; Testdichte << Finance `__tests__`.  
4. **Finance+Projects IA-Konsolidierung** — `FINANCE_PROJECTS_IA_DASHBOARD_CONSOLIDATION.md` (Doku) adressiert ggf. weitere UX-Einen; kein technischer Blocker nachgewiesen.

---

## Priorisierte Reihenfolge (empfohlen)

1. Remote-Migrations- + Env/Cron-Abgleich (Steering-Delivery).  
2. RLS-Stichproben auf kritischen Tabellen (`finance_invoices`, `finance_invoice_project_approvals`, Steering-Outbox).  
3. `page 2.tsx` bereinigen.  
4. Projects-Commercials Smoke in Ops-Doku aufnehmen.
