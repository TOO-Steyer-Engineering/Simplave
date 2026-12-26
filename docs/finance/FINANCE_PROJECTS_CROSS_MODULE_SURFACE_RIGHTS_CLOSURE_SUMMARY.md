# Finance + Projects — Cross-Module Surface → Rechte: Umsetzungszusammenfassung (XRM-11-04)

**Quelle:** `finance_projects_closure_11_of_13_cross_module_surface_role_rights_mapping.json` (Deliverable XRM-11-04).

---

## 1. Kurzüberblick

- **Hauptleistung:** systematischer **Querschnittsnachweis** (Matrix + typisierte Registry + Verweis auf Closure **01**) für **Kern-Surfaces** und **Export-GET-Routen**.
- **Repo-Produktcode:** in diesem Block **bewusst unverändert** (kein offensichtlicher kleiner Guard-Gap); **kleiner** Zusatz: **Vitest** auf Registry-Integrität.

---

## 2. `final_decision_requirements.must_include_lists`

### `changed_files`

- *(keine — keine produktiven Guard-/Nav-/Policy-Edits in XRM-11)*

### `new_files`

- `src/lib/finance/finance-projects-cross-module-surface-rights-closure-scope.ts`
- `src/lib/finance/__tests__/finance-projects-cross-module-surface-rights-closure.test.ts`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_CLOSURE.md`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_CLOSURE_SUMMARY.md`

### `closed_now`

- Querschnitt **UI → Route → Guard → Daten/Policy-Kontext** für die in der **Matrix** aufgeführten **Kern-Surfaces** und **zwei CSV-Exporte** dokumentarisch **geschlossen**.
- **Registry** mit **Evidence-Pfaden** + **Vitest** gegen leere Evidence.
- **Keine** zweite RLS-Wahrheit: Verweis bleibt auf **Closure 01**-Artefakte.

### `remaining_later_items`

- **Vollständige** Abdeckung aller `page.tsx` unter Finance/Projects → **Closure 12** (E2E-Smokes) bzw. fortlaufende Pflege.
- **Einzelne** Server Actions / API-Routen ohne Stichprobe → bei Bedarf **iterativ** ergänzen.
- **Done-Claim** in **13** muss den **Scope** („Kernketten tabellarisch nachweisbar“) **explizit** nennen.

---

## 3. `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Welche zentralen Surfaces sind cross-modular dokumentiert und geschlossen? | Finance-Root, Steering, Documents-Hub, Partners-Hub, Open Items (+ CSV), Payments-CSV, BvA (mit Projects-Link), Section Tree (Nav-Klarstellung), Projects-Hub, Commercials, Abnahmen, zentrale Guard-Helfer — siehe **Matrix** + **Registry**. |
| Welche echten Repo-Änderungen, falls nötig? | **Keine** Produktcode-Änderung; **neu:** Registry, Tests, drei Markdown-Dateien (siehe `new_files`). |
| Welche Restlücken für später / Block 12? | Alle übrigen Pages/Actions; **E2E-Smokes**; ggf. einzelne API-Routen. |
| Querschnitt ehrlich genug für Done-Claim 13? | **Ja**, sofern Claim **Kern-Surfaces + dokumentierte Grenze** reflektiert; nicht „jede Zeile im Repo“. |
