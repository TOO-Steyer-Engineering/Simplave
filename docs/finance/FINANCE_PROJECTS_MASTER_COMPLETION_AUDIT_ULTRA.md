# Finance + Projects — Master Completion Audit **Ultra v3** (Close-or-Cut)

**Audit-ID:** `easy_erp_finance_projects_master_completion_audit_ultra_v3`  
**Quelle:** `finance_projects_master_completion_audit_ultra_v3.json`  
**Modus:** **Audit only** — keine Code-/Migrations-/Refactor-Änderungen (Ausnahme: Deliverable **MUA-05** = reine Registry-`.ts`).  
**Entscheidungsmodus:** **close_or_cut** — kein Aufweichen durch „teilweise reicht“.

**Artefakte:**  
- `FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md` (MUA-02)  
- `FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md` (MUA-03)  
- `FINANCE_PROJECTS_MASTER_DONE_CLAIM_BOUNDARY.md` (MUA-04)  
- `src/lib/finance/finance-projects-master-audit-ultra-scope.ts` (MUA-05)

---

## 1. Executive Summary

Unter **Ultra-Regeln** darf **kein** der **14** Modul-Buckets (inkl. „Gemeinsame Integrationen“) aktuell **`close_now`** heißen: **Rechte/RLS** sind **nicht** matrix-verifiziert, **Go-Live** für **Steering-Delivery** ist **remote/ops-offen**, **Smoke** für **Exports/Reports** fehlt als Nachweis, und es gibt **irreführende** oder **tote** Pfade (**Abnahmen**-Platzhalter, **`page 2.tsx`**).

**Done-Claim:** **`0 %`** der Modul-Buckets dürfen als „**fertig**“ im Ultra-Sinn mitgezählt werden (**`done_claim_zaehlt_mit` = false** für alle Zeilen der Matrix).

**Technischer Fortschritt** im Repo (Tests, Routen, Read-Models) bleibt **hoch** im **Finance-Steering**-Kern — das ist **kein** Widerspruch: Ultra trennt **Repo-Reife** strikt von **ehrlichem Gesamt-Done**.

**Pflicht-Endaussage (JSON):** Die Formulierung **„wir sind nun vollständig fertig“** für **Finance + Projects** ist **nicht** ehrlich haltbar → **Nein** (siehe §13).

---

## 2. Bewertungslogik: Ampel plus Close-or-Cut

| Ampel | Bedeutung (Ultra) |
|-------|-------------------|
| **gruen** | Ehrlich abgeschlossen **und** belastbar integriert — in dieser Audit-Instanz **kein** Bucket erreicht das vollständig. |
| **gelb** | Kern vorhanden, **schließungsbedürftig** vor Done-Claim. |
| **rot** | Gebrochen/fraglich — einzelne Kill-Items; Buckets gesamt **gelb** statt rot, um operative Fläche nicht pauschal zu verleugnen. |
| **grau** | Bewusst später (z. B. **Push**). |

| Close-or-Cut | Done-Claim |
|--------------|------------|
| **close_now** | **Zählt** (`done_claim_zaehlt_mit` = true) — **0×** vergeben. |
| **close_after_fix** | **Zählt nicht** — Mehrheit der Buckets. |
| **cut_from_done_claim** / **cut_or_merge** | Explizit **herausrechnen** (Kill-List). |
| **defer_explicitly** | **Zählt nicht**, blockiert Abschluss **nicht**, wenn auskommuniziert. |
| **needs_product_decision** | **Zählt nicht** bis Entscheid — Bucket Forecast-vs-Ist/Abnahmen. |

---

## 3. Vollständige Modul-Landkarte

**14 Buckets** laut JSON — abgebildet in:

- `FINANCE_PROJECTS_ULTRA_AUDIT_ROWS` (MUA-05)  
- `FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md` (MUA-02)

**Ergänzende Inventare:** `FINANCE_PROJECTS_ROUTE_PAGE_INVENTORY_AUDIT.md`, `finance-projects-master-completion-audit-scope.ts` (v1), `finance-projects-master-audit-sharp-scope.ts` (v2).

---

## 4. Ampel- und Close-or-Cut-Matrix pro Modul

**Vollständige Tabelle:** `FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md`.

**Kern:** **alle** `ampel` = **gelb** (kein Ultra-Grün-Bucket); **alle** `close_or_cut` ∈ {`close_after_fix`, `needs_product_decision`}; **`done_claim_zaehlt_mit` = false**.

---

## 5. Integrationshärte und Wahrheitsprüfung

- **Parallele Darstellungen** (Budget vs. Ist, Forecast-Karten, Plan-Forecast): **technisch** über **`projectId`** und Commercials-Seite **verbunden**, **fachlich** **keine** nachgewiesene **einzige** KPI-Wahrheit → **`needs_product_decision`** für den Ist/Forecast-Bucket.  
- **Finance-Steering** vs. **Rest:** Steering **überproportional** repo-reif; **schmälert** nicht die **Offenheiten** in Reports, RLS, Ops.  
- **Dokumentation** ersetzt **keine** Integration (JSON-Hard-Rule) — Go-Live-Dokus **beschreiben** Lücken, **schließen** sie nicht.

---

## 6. Grafiken, KPI, Forecast-vs-Ist, Exporte, Viewer, Dokumentpfade

| Thema | Ultra-Urteil | Evidence |
|-------|--------------|----------|
| Projekt-Stunden/Forecast sichtbar | **Ja** (Commercials) | `ProjectHoursForecastCommercialsCard.tsx`, `commercials/page.tsx` |
| Monetär + FX-Hinweise | **Ja** | `formatCurrencyRegional`, Read-Model |
| Forecast vs. Ist „wirklich verbunden“ | **Nur** über **gemeinsamen Kontext**, nicht Single-Query | `ProjectBudgetVsActualCard.tsx`, Forecast-Loader |
| Exporte/PDF | **Routen da**, **Done nein** ohne Smoke | `export.pdf/route.ts`, diverse `route.ts` |
| Viewer/Ketten | **heterogen** | `documents/`, Registry |

---

## 7. Rechte, Rollen, RLS, Permissions, Sichtbarkeit

- **Sichtbar:** `requireProjectsRead`, `requirePermission`, `Routes.*`.  
- **Fehlt für Ultra-Done:** **RLS-Matrix** über relevante Tabellen — **blockiert** `close_now` für **alle** datengetriebenen Buckets.

---

## 8. Workflow, Notifications, Delivery, Ops, Remote-Reife

- **Code:** Outbox/Digest-Routen, Steering-Ops-UI, Notification-/Workflow-Libs.  
- **Remote:** **Nicht belegt** — `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` etc. → **`close_after_fix`**.  
- **Push:** **`defer_explicitly`**.

---

## 9. Kill-List und Bereinigungskandidaten

**Vollständig:** `FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md` (MUA-03).

---

## 10. Done-Claim-Grenze: Was darf wirklich als „fertig“ gelten?

**Vollständig:** `FINANCE_PROJECTS_MASTER_DONE_CLAIM_BOUNDARY.md` (MUA-04).

**Kurz:** **Kein** Modul-Bucket im **Ultra-Done-Claim**; nur **präzise Teilbehauptungen** (Repo-Reife ohne Produktions-/Sicherheitsbehauptung).

---

## 11. Must-fix vor Gesamtabschluss

1. **RLS-/Policy-Matrix** (mandanten-/rollenbezogen).  
2. **Steering-Delivery** Remote (Migrationen, Cron, Mail) **oder** schriftlich begrenzter Done-Scope ohne externe Mail.  
3. **Smoke** für kritische **Exports/Reports**.  
4. **Kill-List Hochpriorität:** `page 2.tsx`, Abnahmen-Platzhalter, ggf. Partners-Stub-Entscheid.  
5. **Produktentscheid** Forecast-vs-Ist/Abnahmen-Zielbild.

---

## 12. Explizit später / bewusst ausgenommen

- **Push** (A12c) — `defer_explicitly`, Doku `FINANCE_STEERING_A12C_CHANNELS.md`.  
- **E2E-Gesamtregression** — optional nach Must-fix.

---

## 13. Endurteil mit Prozentband und Abschlussentscheidung

### 13.1 Prozent „dürfen als fertig gezählt werden“

**0 %** der **14 Modul-Buckets** (Ultra-Done-Definition).

*(Separat, nicht Done-Claim: technische Repo-Reife grob **~55–70 %** „implementiert“, ohne behauptete Produktions-/Sicherheits-Schließung — bewusst **nicht** als „fertig“ verkauft.)*

### 13.2 Pflichtlisten (JSON `required_lists`)

| Liste | Inhalt |
|-------|--------|
| **close_now** | *(leer)* |
| **close_after_fix** | Finance Steering, Overview, Receivables, AP, Payments, Expense/Docs, Project Finance, Hours Forecast, Dashboards, Reports/Exports, Notifications/Delivery, Cross-perm, Gemeinsame Integrationen |
| **cut_from_done_claim** | Kill-Items: Abnahmen-Platzhalter, `page 2.tsx` (nach Merge/Delete aus Claim entfernen) |
| **cut_or_merge** | `page 2.tsx` → **merge/delete** |
| **defer_explicitly** | Push-Kanal |
| **needs_product_decision** | Bucket „Ist-Stunden / Abrechnung / Forecast-vs-Ist“ (inkl. Abnahmen vs. parallele KPI-Bausteine) |
| **kill_list_hochprioritaer** | RLS-Matrix; Steering Ops/Remote; `page 2.tsx` + Abnahmen; Export/Report-Smoke |

### 13.3 Pflicht-Endfrage: Darf „wir sind nun vollständig fertig“ gesagt werden?

**Nein.**

---

## Deep Checks (JSON) — Kurzbelege

1. **Stunden Darstellung sichtbar/verlinkt/geschützt:** Ja — `commercials/page.tsx`, `requireProjectsRead`, Forecast-Karte.  
2. **Forecast/monetär/Ist verbunden:** Nur **kontextuell** (`projectId`), **nicht** als eine zusammengeführte fachliche Wahrheit ohne Produktentscheid.  
3. **Project-Finance Done-tauglich:** **Teilfortschritt** — Read-Model stark, **ohne** Ultra-RLS.  
4. **Reports/Exporte produktiv:** **Nicht belegt** ohne Smoke.  
5. **Unterhalb Steering gelb:** **Ja** — Reports, Platzhalter, RLS.  
6. **Docs/Tests täuschen Fertigstellung:** Ultra verlangt **Integration + RLS + Ops** — daher **kein** Überbewerten.

---

*Ende Ultra v3 Hauptdokument (MUA-01).*
