# Finance + Projects — RLS-/Policy-Matrix-Audit (Closure **01 von 13**)

**Audit-ID:** `easy_erp_finance_projects_closure_01_of_13_rls_policy_matrix_v1`  
**Quelle:** `finance_projects_closure_01_of_13_rls_policy_matrix.json`  
**Modus:** **Audit only** — keine produktiven Codeänderungen, keine Migrationen, keine Policy-Änderungen (Deliverable **RLS-03** = typisierte Registry-Datei).  
**Sprache:** Deutsch

**Artefakte:**  
- `FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md` (RLS-02)  
- `FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md` (RLS-04)  
- `src/lib/finance/finance-projects-rls-policy-audit-scope.ts` (RLS-03)

**Projekt-Closure-Überblick (JSON):** Dieser Block ist **Nr. 1 von 13** („jetzt“); die Punkte 2–13 bauen darauf auf.

---

## 1. Executive Summary

Dieser Block liefert eine **repo-nachweisbare** erste **RLS-/Policy-/Surface-Matrix** für ausgewählte **kritische** Finance- und Projects-Pfade. **Nachgewiesen** sind u. a.:

- **Finance Steering:** mehrere `finance_steering_*`-Tabellen mit **`CREATE POLICY`** in den Migrationen `20260410140000` bis `20260422130000` (saved views, org presets, usage, watchlists, A10 suppression, A11a prefs, workflow items/audit).  
- **External Delivery:** `finance_steering_external_delivery_outbox` und `finance_steering_external_digest_ledger` mit **RLS enabled**; Migration **`20260422120000_finance_steering_a11a_external_delivery.sql`** dokumentiert explizit **keine authenticated policies** auf der Outbox — Verarbeitung über **Service Role**; API-Routen **`outbox/route.ts`** / **`digest/route.ts`** mit **`CRON_SECRET`**-Gate (optional).  
- **Projekt-Finance (FPTRM1):** `20260410120000_fptrm1_project_finance_read_rls.sql` — Policies auf **`finance_invoices`** und **`finance_invoice_project_approvals`** mit **`projects_core_can_read()`** und Projektmitgliedschaft.  
- **Server-Gates (Stichproben):** `requireFinanceRead` auf `steering/page.tsx`, `finance/page.tsx` (Zeile 68), `open-items/page.tsx`, `payments/page.tsx` (Zeile 37), `finance-core-accounts-payable/page.tsx` (Zeile 42); `requireProjectsRead` auf `projects/page.tsx`, `projects/reports/page.tsx`, `commercials/page.tsx`; **`finance.manage`** auf `steering-ops/page.tsx`.

Die Matrix ist für die **gesamte** Oberflächenfläche **nicht geschlossen** (82+55 Pages); siehe **§8** und **RLS-04**.

---

## 2. Bewertungslogik und Grenzen

| Prinzip | Umsetzung |
|---------|-----------|
| Keine RLS aus Dateinamen raten | Nur **Migrationstext** oder **explizit** zitierte Policy-Namen. |
| Ebenen trennen | **UI-Sichtbarkeit**, **Server-Guard**, **Action/API**, **RLS** getrennt dokumentiert. |
| Konservativ | Fehlender Nachweis → Status **offen** / **teilweise nachgewiesen** / **nur serverseitig gegatet**. |
| Kein Fix | Keine Policy-Änderungen in diesem Block. |

**Status-Vokabular** (JSON): nachgewiesen · teilweise nachgewiesen · offen · unklar · nur serverseitig gegatet · policy im repo vorhanden aber nicht sicher surface-zugeordnet  

**Risiko-Vokabular:** niedrig · mittel · hoch · kritisch

---

## 3. Geprüfte Surface-Klassen

Laut JSON `must_include_surface_types`:

| Klasse | Behandlung in diesem Block |
|--------|----------------------------|
| `page.tsx` | Stichprobe: Steering, Finance-Root, Open Items, Payments, AP, Projects-Root, Reports, Commercials |
| `route.ts` (API/Export) | Outbox, Digest, `export.pdf` |
| Server Actions | Erwähnt bei Steering (`_actions/*`), nicht jede Datei geöffnet |
| Lib-Loader/Resolver | Steering-Snapshot, FPTRM1 Read-Models, Open-Items-Service (Namen) |
| Permission helpers | `requirePermission.ts` (Import in Pages) |
| Supabase `CREATE POLICY` | Grep/Lesen der genannten `finance_steering_*` und FPTRM1-Migrationen |

---

## 4. RLS-/Policy-Matrix

**Zentrale Tabelle:** `FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md`  
**Maschinenlesbare Kernzeilen:** `FINANCE_PROJECTS_RLS_POLICY_MATRIX_ROWS` in `finance-projects-rls-policy-audit-scope.ts`.

---

## 5. Kritische Lücken

1. **Unvollständige Abdeckung** aller `must_cover_buckets`-Surfaces durch einzelne Matrixzeilen.  
2. **Open Items / AR**: Guard belegt, **Policy→Tabelle** nicht in diesem Dokument aus Migration extrahiert.  
3. **Export-Routen**: nur **eine** Route detailliert; Muster „Session + RLS ohne `requireFinanceRead` in route“ für **PDF** dokumentiert — **gleiche Prüfung** für übrige Exporte ausstehend.  
4. **ReportsClient**: möglicher **Client-Side**-Datenzugriff — Kette **Page-Guard → Daten** nicht vollständig ohne Lesen der Client-Datei.

---

## 6. Bucket-Auswirkung auf die bisherigen Audits (Ultra/Sharp/v1)

| Audit-Thema | Auswirkung nach Block 01 |
|-------------|---------------------------|
| „RLS-Matrix fehlt“ | **Teilweise adressiert:** Kern **Steering + FPTRM1 + Delivery-Pattern** sind **belegt**; **Gesamtmatrix** weiterhin **lückenhaft** → Ultra-**gelb** in Rechte-Dimension **bleibt**, aber **weniger unkatalogisiert**. |
| Done-Claim | **Unverändert** negativ für Gesamt-**close_now**, da Block 01 **explizit** nicht alle Surfaces schließt. |

---

## 7. Priorisierte Fixliste

Siehe **`FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md`** (Blocker / Required / Later).

---

## 8. Ehrliches Gesamturteil für Rechte/RLS

**Teilerfolg:** Für **Steering-Domäne**, **FPTRM1 Projekt-Finance-Read**, **Workflow-Tabellen**, **A11a Prefs**, **A10 Suppression**, **Delivery-Outbox/Digest-Modell** liegt ein **belastbarer Repo-Nachweis** (Migrationen + ausgewählte Surfaces) vor.

**Kein Gesamtabschluss:** Die **fehlende RLS-/Policy-Matrix** aus den Audits ist für die **gesamte** Finance+Projects-Oberfläche **noch nicht geschlossen**; dieser Block ist **Schritt 1** und liefert **Grundlage** für die Punkte **2–13**.

---

## Deep Checks (JSON) — Ergebnisse mit Evidence

1. **Steering nicht nur requirePermission:** **Bestätigt** — `steering/page.tsx` nutzt **`requireFinanceRead`**; zahlreiche **`finance_steering_*`-Policies** in Migrationen; **Outbox** absichert **nicht** über authenticated RLS sondern **Service Role** (`20260422120000_*` + `outbox/route.ts`).  
2. **Project Commercials / Forecast / Read-Models:** **`requireProjectsRead`** auf `commercials/page.tsx`; **FPTRM1** Policies auf `finance_invoices` / `finance_invoice_project_approvals` **in Migration nachgewiesen**.  
3. **Exports `route.ts`:** **`export.pdf/route.ts`** — `getUser()` + **`from("finance_invoices")`**; Schutz über **Session + RLS** (kein zusätzlicher `requireFinanceRead` in der Route) — **teilweise nachgewiesen** (Policiestext für alle SELECT-Szenarien nicht Zeile für Zeile verifiziert).  
4. **Workflow/Notification/Delivery-Tabellen:** **Workflow** Policies **nachgewiesen**; **Suppression** Policy **nachgewiesen**; **Outbox** ohne auth policies **nachgewiesen**.  
5. **Reports/Hub:** **Reports** Page: **`requireProjectsRead`** **nachgewiesen**; **tiefe** Role/Policy-Kette für **Client-Inhalt** → **offen**.  
6. **Nur Page-Guard ohne Policy-Zuordnung:** explizit bei **Open Items**, **Payments**, **BvA**, **Documents**, **vielen** nicht tabellierten Pages markiert.

---

## Listen (JSON `must_include_lists`)

Siehe **`FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md`** Abschnitt „Listen“.

---

## Pflichtantworten (JSON `final_decision_requirements.must_answer`)

| Frage | Antwort |
|-------|---------|
| Ist die fehlende Matrix für **kritische** Surfaces **geschlossen**? | **Nein** — **Teilmenge** geschlossen/belegt. |
| Welche Buckets bleiben **gelb**? | **Alle**, bis Matrix vollständig; **am wenigsten gelb**: **Project Finance (FPTRM1)** + **Steering-Tabellenblock**. |
| Welche Surfaces **kritisch offen**? | Vollständige Page-Fläche; **ReportsClient**-Interna; **restliche Export-Routen**. |
| Folgearbeiten? | **RLS-04** Required/Blocker. |

---

*Ende Hauptdokument RLS-01.*
