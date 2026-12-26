# Finance + Projects — Post-Closure 11a: Cross-Module Rights Deepening

**Quelle:** `finance_projects_postclosure_11a_cross_module_rights_deepening.json`  
**Bezug:** [`FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_MATRIX.md`](./FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_MATRIX.md) (Closure 11), Post-Closure 03a/03b.

---

## 1. Executive Summary

Block 11a erweitert den dokumentierten Cross-Module-Querschnitt **über die Closure-11-Kernmatrix hinaus** um die drei JSON-Prioritäten **XRM-11A-01** (weitere Finance-Listen/Export-Umgebung), **XRM-11A-02** (Projects Reports inkl. Plus-Layouts vs. Server-Pages) und **XRM-11A-03** (CTA-/Jump-Journeys). Es gibt eine **typisierte Registry**, eine **erweiterte Matrix**, **Vitest-Invarianten** auf den referenzierten Quellpfaden sowie einen **kleinen Repo-Fix**: Alias-Seite **`/dashboard/finance/receivables-analytics`** → kanonische Receivables-Analytics-URL inkl. Query-String.

---

## 2. Scope und Auswahl der Vertiefung

Auswahl entspricht exakt `must_prioritize_additional_surface_groups` (drei Gruppen). Keine Vollinventur aller Seiten, keine neue Rechtearchitektur, keine Migration.

---

## 3. Vertiefte Surface-Gruppen

| ID | Inhalt |
|----|--------|
| **XRM-11A-01** | Rechnungen, Kunden, AP, Vendor-Payment-Runs, Receivables-Analytics (inkl. Kurzpfad-Alias und Plus-Gate auf der Kanon-Seite). |
| **XRM-11A-02** | Reports-Hub, Status, Meilensteine, Budget-vs-Ist, KPI/Heatmaps/Snapshots mit Unterscheidung **requireProjectsRead** vs. **requireProjectsPlus** (Layout). |
| **XRM-11A-03** | Commercials→BvA, Documents→Registry, Partners→Kunden/Vendoren, Rechnungen→Exporte/PDF. |

---

## 4. Deepening-Matrix

Vollständige Tabelle: [`FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_MATRIX.md`](./FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_MATRIX.md).

---

## 5. Kleine Fixes oder Stabilisierungsschritte

- **`src/app/(main)/dashboard/finance/receivables-analytics/page.tsx`:** permanente Weiterleitung auf `Routes.finance.receivablesAnalytics` mit Erhalt der Query-Parameter.  
- **`src/lib/routes.ts`:** Konstante `receivablesAnalyticsAlias`.  
- **`src/lib/finance/finance-projects-cross-module-rights-deepening-scope.ts`** + **`…cross-module-rights-deepening.test.ts`** + vier Doku-Dateien.

---

## 6. Bewusst offene Restpunkte

- **Gesamtfläche** aller Finance-/Projects-`page.tsx`: weiterhin bewusst nicht zeilenweise in diesem Block (siehe Closure-11-Zeile „defer“).  
- **Runtime-Rollenstichproben** (Login als Rolle X): nicht Teil dieses Blocks; Umgebungsabhängigkeit.

---

## 7. Fortschritt gegenüber Closure 11

Closure 11 hat die **Kern-Surfaces** tabelliert; 11a **verbreitert** den nachweisbaren Querschnitt um **operative Listen** (AP, Vendor Runs), **Receivables-Analytics** inkl. **Plus-/Alias-Klarstellung**, die **gesamte Reports-Unterbaum-Guard-Struktur** und **vier benannte Journeys** mit Evidence in Tests und Matrix.

---

## 8. Ehrliches Abschlussurteil für 11a

**Closure 11 nach 11a:** **`done_with_limitations`** — der Cross-Module-Nachweis ist **substanzielle** geschärft und über „mostly_done“ hinaus dokumentiert/testiert; eine **vollständige Produktflächen-Abschlussmatrix** bleibt bewusst außerhalb des Scopes (wie in Closure 11 vereinbart).

Registry: `src/lib/finance/finance-projects-cross-module-rights-deepening-scope.ts`.
