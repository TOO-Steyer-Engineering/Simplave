# Finance + Projects — Cross-Module Surface → Rolle → Rechte: Closure-Hauptdokument (XRM-11-01)

**Quelle:** `finance_projects_closure_11_of_13_cross_module_surface_role_rights_mapping.json` (Deliverable XRM-11-01).  
**Modus:** `decide_now_document_systematically_execute_only_if_small_gap_is_obvious` — **kein** Permissions-Großrefactor, **keine** Migration, **keine** zweite Policy-Wahrheit neben Closure **01**.  
**Registry:** `src/lib/finance/finance-projects-cross-module-surface-rights-closure-scope.ts`.  
**Vorgänger-RLS-Block:** `docs/finance/FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md`, `FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md`, `src/lib/finance/finance-projects-rls-policy-audit-scope.ts`.

---

## 1. Executive Summary

Dieser Block liefert den **fehlenden Querschnittsnachweis** zwischen **sichtbaren Surfaces** (Navigation, `Routes.finance` / `Routes.projects`, zentrale `page.tsx`), **Server-Guards** (`requireFinanceRead`, `requireProjectsRead`, `requireAnyPermissionOr403` auf Export-`route.ts`), und dem **Daten-/RLS-Kontext** (wie in Closure **01** dokumentiert, insb. FPTRM1 / Steering). Ergebnis: **Matrix** (XRM-11-02), **typisierte Registry** mit Evidence-Pfaden (XRM-11-03), **Vitest-Invariante** auf Registry-Vollständigkeit, **Zusammenfassung** (XRM-11-04). **Keine** produktiven Guard-/Nav-Änderungen waren in diesem Durchlauf nötig (kein offensichtlicher kleiner Gap); die Kette ist für die **priorisierten Kern-Surfaces** aus den Closures **02–10** **stabil nachweisbar**.

---

## 2. Scope und Querschnittslogik

- **Im Scope (laut JSON):** `Routes.finance` / `Routes.projects`, **FinanceSectionTree** und Layout-Nav, **zentrale** Finance-/Projects-`page.tsx` aus den bearbeiteten Closures, **Export-/Deep-Link**-Beispiele (Closure **03**-Pfad: CSV-Exports mit `requireAnyPermissionOr403`), **Guard-Helfer** in `requirePermission.ts`, **Verweis** auf RLS-Artefakte Closure **01**.
- **Querschnittslogik:** Pro Surface **vier Ebenen** getrennt, aber in **einer Zeile** der Matrix verbunden: (1) **Sichtbarkeit** (Nav/Link), (2) **Route/Surface-Typ**, (3) **Server-Guard / API-403**, (4) **Tenant-/RLS-Datenkontext** (Tabellen/Policies laut Closure 01, nicht neu erfunden).
- **Nicht im Scope:** Vollständige Abdeckung aller **82+55** Pages, neue Rollenmatrix, RLS-Änderungen.

---

## 3. Relevante Surfaces und Rollen-/Rechteketten

| Kategorie | Surfaces (Auszug) | Guard / Permission (Kurzform) | Datenkontext (Kurzform) |
|-----------|-------------------|--------------------------------|-------------------------|
| Finance Hub & Steuerung | `/dashboard/finance`, `/dashboard/finance/steering` | `requireFinanceRead` → `finance.read` \| `write` \| `manage` | Steering-/Open-Items-/Zahlungsdaten tenant-scoped; RLS siehe Closure 01 |
| Finance Hubs (08/09) | `/dashboard/finance/documents`, `/dashboard/finance/partners` | `requireFinanceRead` | Read-only Hub; keine zusätzliche Policy-Ebene |
| Finance Exporte | `open-items/export.csv`, `payments/export.csv` | `requireAnyPermissionOr403` mit gleicher Finance-Permission-Menge | Supabase-Select unter Auth; RLS auf Tabellen |
| Cross-Modul | BvA-Link von **Projects Commercials** → `/dashboard/finance/budget-vs-actual` | Zielseite: `requireFinanceRead`; Quellseite: `requireProjectsRead` | Nutzer braucht **beide** Rechte für die kombinierte Journey |
| Projects | `/dashboard/projects`, `/dashboard/projects/[id]/commercials`, Abnahmen | `requireProjectsRead` | `projects`-Tabellen + FPTRM1-Migrationen (Closure 01) |
| Navigation | `FinanceSectionTree`, `layout.tsx` Finance-Gruppe | **Kein** eigener Guard am Tree; **Ziel-`page.tsx`** gated | Nav kann Link zeigen; ohne Recht: Redirect auf Zielroute |

---

## 4. Cross-Module-Matrix

Vollständige Tabelle mit den vom JSON geforderten Spalten: **`docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_MATRIX.md`**.

---

## 5. Direkt geschlossene oder bestätigte Punkte

- **Kernketten** für Finance-Root, Steering, Documents-Hub, Partners-Hub, Open Items (+ CSV), BvA (inkl. Projects-Link), Projects-Root, Commercials, Abnahmen, Payments-CSV: **Guard + Evidence** in Registry/Matrix **eingetragen** → **`confirm_as_stable`**.
- **Vitest:** jede Registry-Zeile hat **mindestens einen** Evidence-Pfad (Regression gegen leere Stubs).

---

## 6. Bewusst spätere oder ausgelagerte Punkte

- **Vollständige** Abdeckung aller Finance-/Projects-Routen und jeder Server Action: **`defer_with_scope_label`** → sinnvoll **Closure 12** (E2E-Smokes) / laufende Pflege.
- **Client-only** UI ohne erneuten Server-Roundtrip: bleibt generell **risikobehaftet**; hier nicht einzeln inventarisiert.

---

## 7. Auswirkung auf die bisherigen Audits

- Closure **01** bleibt die **kanonische** RLS-/Policy-Quelle; XRM-11 **verknüpft** dieselben Befunde mit **UI-Route und Guard**, ohne neue Widersprüche einzuführen.
- **„Gelb“** aus „fehlendem Querschnitt“ wird für die **tabellierten Kern-Surfaces** **reduziert**; verbleibendes Gelb = **Fläche** (alle Pages), explizit in Matrix/Registry als **`full-finance-projects-page-coverage`** ausgewiesen.

---

## 8. Ehrliches Abschlussurteil für diesen Block

- **Ja:** Es gibt einen **belastbaren** dokumentierten Querschnitt für **priorisierte** Finance-/Projects-Surfaces **plus** Export-Pfade **plus** Guards — mit **Registry + Test**.  
- **Ehrliche Grenze:** Der Done-Claim in **13** darf **nicht** behaupten, „jede Page“ sei einzeln verifiziert; er kann aber stützen: **Kernketten** und **Closure-01-Verdrahtung** sind **querschnittlich nachweisbar**, Rest ist **klein und benannt** (→ Punkt 12).

---

## `final_decision_requirements.must_answer` (Kurzantworten)

| Frage | Antwort |
|--------|---------|
| Welche zentralen Surfaces sind cross-modular dokumentiert und geschlossen? | Siehe Matrix § Zeilen + Registry-IDs (Finance-Root, Steering, Documents, Partners, Open Items+Export, BvA, Payments-Export, Projects-Hub, Commercials, Abnahmen, Guards). |
| Welche echten Repo-Änderungen? | Siehe **XRM-11-04** — u. a. **neue** Registry-, Test- und Doku-Dateien; **keine** Guard-/Policy-Codeänderung in diesem Block. |
| Welche Restlücken für 12/13? | Gesamt-Page-Fläche; E2E-Smokes in Closure **12**; Done-Claim-Formulierung in **13**. |
| Querschnitt ehrlich genug für Done-Claim 13? | **Ja für Kernpfade**; **mit** explizitem Scope-Hinweis auf nicht tabellierte Fläche. |
