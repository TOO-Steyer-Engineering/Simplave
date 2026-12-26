# Finance + Projects — Reports/Exports Smoke-Audit (Closure **03 von 13**)

**Audit-ID:** `easy_erp_finance_projects_closure_03_of_13_smoke_matrix_reports_exports_v1`  
**Quelle:** `finance_projects_closure_03_of_13_smoke_matrix_reports_exports.json`  
**Modus:** `audit_and_closure_prep` mit `no_unapproved_productive_changes`.  
**Abhängigkeiten (JSON):** Closure **01/13** (RLS-Matrix), Closure **02/13** (Steering Delivery Go-Live) — Status im JSON-`project_closure_overview`: **erledigt** für 1 und 2.

**Artefakte:**  
- `FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_MATRIX.md` (SMK-03-02)  
- `FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md` (SMK-03-04)  
- `src/lib/finance/finance-projects-reports-exports-smoke-scope.ts` (SMK-03-03)

**Grundlage:** `FINANCE_PROJECTS_ROUTE_PAGE_INVENTORY_AUDIT.md` und Master-Audits — **konkretisiert** durch diese Matrix.

---

## 1. Executive Summary

Es liegt eine **zentrale Smoke-Matrix** mit **Repo-Nachweisen** (Routen, Guards, bekannte UI-Links) für **kritische Finance-Exporte** (CSV/PDF/technisch), **Projects-Projektlisten-Exporte** (CSV/Excel-CSV) und **Projects-Reports** (Hub + Unterseiten) vor.

**Kein ausgeführter Smoke-Test** wurde in diesem Block durchgeführt — die Spalte **`smoke_status`** beschreibt daher **Dokumentations- und Code-Review-Stand**, keine Laufzeitbelege für korrekte Dateiausgabe unter Last.

**Kritische Befunde:** Mehrere Finance-Exporte existieren als **`route.ts`**, ohne in diesem Audit **verifizierten** UI-Link (insb. **Rechnungslisten-CSV** laut Grep in `FinanceInvoicesClient.tsx`). **ReportsClient** ist **rein clientseitig** navigational; **Datenlast** liegt auf den **jeweiligen** `page.tsx` der Unterreports (teilweise hier nur als Dateipfad belegt).

---

## 2. Bewertungslogik und Scope

| Regel | Anwendung |
|-------|-----------|
| Nicht nur Existenz | Matrix trennt **user_entry_point**, **auth_guard**, **expected_output**. |
| Kein „Export fertig“ ohne Nutzbarkeit | Ohne Smoke = **nicht** `nachgewiesen` im Sinne ausführbarer Prüfung. |
| Finance + Projects | Getrennte Tabellenblöcke in der Matrix. |
| Kritikalität | **kritisch** für monetäre Kernexporte (Open Items, Payments, AP, Invoice PDF); **hoch** für Listen/Projects; **mittel/niedrig** für Plus-Reports bzw. Mailto. |

**Scope:** JSON `must_cover_categories` und `must_cover_examples` — abgedeckt durch die aufgeführten Zeilen; **`docs/upload`** unter Projects ist **kein** Report/Export im Sinne der Matrix und **nicht** aufgeführt.

---

## 3. Kritische Report- und Exportgruppen

1. **Finance CSV** — Open Items, Payments, AP, Invoices (+ Items), Customers, Receivables Plus.  
2. **Finance PDF** — Rechnungs-PDF.  
3. **Finance technisch** — Vendor Run JSON/XML.  
4. **Projects CSV** — Tenant-Projektliste (`export.csv` / `export-excel.csv`).  
5. **Projects Reports** — Hub + Status, Meilensteine, Budget-vs-Ist, Plus: KPI, Heatmaps, Snapshots.

---

## 4. Smoke-Matrix

Vollständige Tabelle: **`FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_MATRIX.md`**.

---

## 5. Blocker und Nutzbarkeitslücken

Siehe **SMK-03-04** (Blocker / Required / Later).

---

## 6. Priorisierte Smoke-Empfehlung

1. **Prio 1:** Open Items (CSV + Bulk), Payments (CSV + Excel-CSV), AP CSV, Invoice PDF.  
2. **Prio 2:** Projects Export CSV/Excel, Reports **Status** (Server-Daten nachgewiesen).  
3. **Prio 3:** Invoice-Listen-CSV nach Klärung UI/Deep-Link.  
4. **Prio 4:** Vendor JSON/XML mit Test-`runId`.  
5. **Plus-Reports** nur mit Plus-Tenant oder als **`nicht im Abschlussscope`**.

---

## 7. Auswirkung auf die bisherigen Audits

| Audit | Update |
|-------|--------|
| Sharp/Ultra „Exports ohne Smoke“ | **Konkretisiert** durch Zeilenliste + Priorität (`FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_ROWS`). |
| Closure 01 RLS | Exporte nutzen **Session + Permissions**; vollständige RLS-Zuordnung bleibt **Closure 01**-Follow-up. |
| Closure 04 (nächster) | Kann **fehlende UI-Einstiege** (Invoice-CSV etc.) als Kill-/Repair-Kandidaten übernehmen. |

---

## 8. Ehrliches Gesamturteil für Reports/Exports

**Repo:** Export- und Report-Routen sind **weitgehend vorhanden**; viele Guards **`requireAnyPermissionOr403`** / **`requireProjectsRead`** sind **im Code nachweisbar**.

**Smoke/Nutzbarkeit:** **nicht** belastbar als **abgeschlossen** — **ausgeführte** Prüfungen und teils **UI-Einstiege** fehlen noch.

---

## Deep Checks (JSON)

1. **route.ts vs. Entry-Points:** Für mehrere Exporte **UI-Link** belegt (Open Items, Payments, AP, Receivables Plus, Projects-Liste); für **Invoice-Listen-CSV** in `FinanceInvoicesClient.tsx` **kein** Export-Link gefunden → **explizit markiert**.  
2. **ReportsClient:** **Nur** Navigation; **kein** Server-Datenfetch in dieser Komponente — Datenpfad auf **Unter-`page.tsx`** verlagert (z. B. `status/page.tsx` mit Queries).  
3. **PDF/CSV-Output:** Kein Laufzeitvergleich zu erwartetem Inhalt — **offen** bis Smoke.  
4. **Remote:** Sinnvolle Smokes mit **RLS** und **Prod-Daten** → **remote/betrieblich noetig**.  
5. **Trennung:** `nur route vorhanden` vs. `teilweise nachgewiesen` vs. `lokal pruefbar` in Matrix-Spalte **`smoke_status`** verwendet.

---

## Listen (JSON)

Vollständig in **SMK-03-04**: `reports_exports_now_reliably_covered`, `reports_exports_still_open`, `reports_exports_need_remote_smoke`, `reports_exports_required_follow_up_actions`.

---

*Ende SMK-03-01.*
