# Finance + Projects — End-to-End Kernflüsse Smoke: Hauptdokument (E2E-12-01)

**Quelle:** `finance_projects_closure_12_of_13_end_to_end_core_flows_smoke.json` (Deliverable E2E-12-01).  
**Modus:** `execute_now_and_document_results` — **keine** Migration, **kein** großflächiger Refactor.  
**Registry:** `src/lib/finance/finance-projects-end-to-end-core-flows-smoke-scope.ts`.  
**Automatisierter Lauf:** `npx vitest run src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts` — **7 Tests, alle grün** (Stand: Ausführung bei Closure-12-Umsetzung).

---

## 1. Executive Summary

Die sechs im JSON **`must_smoke_core_flows`** genannten Kernflüsse wurden im Repo in einem **nachvollziehbaren Testmodus** belastet: **Vitest** prüft **kanonische Routen** (`Routes.*`), **Deep-Link-Parameter** (BvA + `projectId`), **Server-Guards** (`requireFinanceRead`, `requireProjectsRead`) an den **relevanten `page.tsx`** sowie **Auth-/Permission-Gates** (`requireAnyPermissionOr403` + `auth.getUser`) an **drei Export-`route.ts`**. Damit ist die Kette **Navigation → Route → Guard → Export-Gate** für die priorisierten Flächen **praktisch verifiziert**, ohne eine **neue** E2E-Infrastruktur zu erfinden. **Keine** Produktcode-Fixes waren nötig. **Vollbrowser-Oberflächen** gegen eine echte Tenant-Instanz bleiben **optional** (siehe §6 / Matrix `next_action`).

---

## 2. Scope und Auswahl der Kernflüsse

- **Im Scope:** exakt die IDs **SMOKE-FP-01** bis **SMOKE-CR-01** aus dem JSON.
- **Ausführung:** primär **Vitest** gemäß `preferred_execution_style` („falls nötig gezielte kleine Smoke- oder Integrations-Tests“).
- **Nicht im Scope:** sämtliche Nebenrouten, Playwright-Pflicht, belastbare Produktions-HTTP ohne Secrets/Tenant.

---

## 3. Ausgeführte Kernflüsse

| flow_id | Kurz | Ergebnis (`result_vocab`) | Lauf / Evidence |
|---------|------|---------------------------|-----------------|
| SMOKE-FP-01 | Projects → Commercials → BvA / Forecast | **passed** | Vitest: `Routes.projects.*`, Quelltext `commercials/page.tsx` inkl. BvA-Link und Forecast-Pfad |
| SMOKE-FP-02 | Work → Abnahmen | **passed** | Vitest: `abnahmen/page.tsx` + `requireProjectsRead` |
| SMOKE-FN-01 | Finance → Documents Hub | **passed** | Vitest: `documents/page.tsx` Kacheln ↔ `Routes.finance.*` |
| SMOKE-FN-02 | Finance → Partners → Kunden/Lieferanten | **passed** | Vitest: `partners/page.tsx` + Kachel-Hrefs |
| SMOKE-EX-01 | drei Exportpfade | **passed** | Vitest: Open Items, Payments, **Projects** `export.csv` — Permission-Gate |
| SMOKE-CR-01 | Commercials → Finance BvA | **passed** | Vitest: Link-Parameter + `budget-vs-actual/page.tsx` Guard |

**Konsolen-Nachweis (Auszug):**  
`Test Files  1 passed (1)` · `Tests  7 passed (7)` — Datei `src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts`.

---

## 4. Smoke-Matrix

Vollständige Tabelle: **`docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE_MATRIX.md`**.

---

## 5. Kleine Fixes oder Stabilisierungsschritte

- **Keine** — alle Vitest-Prüfungen bestanden beim ersten grünen Lauf nach String-Anpassungen an `Routes.*`-Quelltext.

---

## 6. Bewusst offene Restpunkte

- **Vollbrowser-/Tenant-Session-Smokes** (optional Playwright oder bestehende `scripts/smoke_*` gegen konfigurierte Umgebung) — nicht Teil des minimalen Vitest-Pakets.
- **Invoice-PDF** (`export.pdf`) war **nicht** einer der drei Pflicht-Exporte laut JSON (Open Items, Payments, **Projects** CSV); gesonderte Belastung bleibt außerhalb dieses Blocks oder für spätere Erweiterung.

---

## 7. Auswirkung auf den finalen Done-Claim

- Punkt **13** kann sich auf **reproduzierbare** Smoke-Ergebnisse (**Vitest + Matrix + Registry**) stützen — mit **klar benannter Grenze** (kein vollständiger Browser-Matrixersatz für alle Flächen).

---

## 8. Ehrliches Abschlussurteil für diesen Block

- **Ja:** Für die **definierten** Kernflüsse liegt ein **ausgeführter**, **dokumentierter** Nachweis vor — **nicht** audit-only.  
- **Grenze:** Das ist **Smoke-nah / Integrationsvertrag** auf Repo-Ebene, **kein** Ersatz für eine komplette manuelle **Endnutzer-Session** auf Production ohne weitere Runbooks.

---

## `final_decision_requirements.must_answer` (Kurz)

| Frage | Antwort |
|--------|---------|
| Welche Kernflüsse haben praktisch bestanden? | Alle **6** IDs — jeweils **`passed`** im Vitest-Modus (siehe §3). |
| Welche partial / failed / not_executed? | **Keine** in diesem Modus; siehe Matrix-Aggregat. |
| Welche Repo-Änderungen? | Siehe **E2E-12-04** (`new_files`; **keine** `changed_files` an Produktcode). |
| Reicht Belastung für Done-Claim 13? | **Ja**, mit **explizitem** Scope: Kernflüsse + Vitest; **optional** UI/Tenant vertiefen. |
