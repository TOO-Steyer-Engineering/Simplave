# Finance + Projects — Closure 05: Abnahmen-Route (Umsetzungszusammenfassung)

**Quelle:** `finance_projects_closure_05_of_13_abnahmen_execution.json` (Deliverable ABN-05-05).  
**Modus:** `execute_now` / `allowed_productive_changes: true`.

---

## 1. Was wurde konkret im Repo umgesetzt

- Die Route `…/work/abnahmen` ist **keine reine Coming-Soon-Seite** mehr.
- **Server-Gate:** `requireProjectsRead` wie bei anderen Projektseiten.
- **Projektkontext:** Lesend aus `public.projects` (id, code, name, is_active) über `loadProjectAbnahmenPageContext`; bei fehlendem Projekt `notFound()`.
- **UI:** Neue Server-Komponente mit Kopfzeile, Projektkontext-Karte, Status-, Kontext-, Offene-Punkte- und Voraussetzungs-Bereichen sowie Hinweis **„Erste Version“** und ehrlicher **No-persistent-acceptance-data**-Kommunikation.
- **Duplikat:** `page 2.tsx` im gleichen Ordner **gelöscht**.
- **i18n:** Neue Schlüssel unter `projectWork.abnahmen.*` in **de, en, es, fr, it, nl, pl, ru**.
- **Tests:** Mapper-Unit-Test + jsdom-Render-Test ohne „coming soon“-Text.

---

## 2. Welche Dateien wurden geändert/neu angelegt/gelöscht

### `changed_files`

- `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx`
- `src/i18n/messages/de.ts`
- `src/i18n/messages/en.ts`
- `src/i18n/messages/es.ts`
- `src/i18n/messages/fr.ts`
- `src/i18n/messages/it.ts`
- `src/i18n/messages/nl.ts`
- `src/i18n/messages/pl.ts`
- `src/i18n/messages/ru.ts`

### `new_files`

- `src/lib/projects/project-abnahmen-read-model.ts`
- `src/lib/projects/__tests__/project-abnahmen-read-model.test.ts`
- `src/components/projects/ProjectAbnahmenWorkbench.tsx`
- `src/components/projects/__tests__/ProjectAbnahmenWorkbench.test.tsx`
- `docs/finance/FINANCE_PROJECTS_ABNAHMEN_CLOSURE_05_SUMMARY.md`

### `deleted_files`

- `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx`

---

## 3. Wie sieht die neue Abnahmen-Seite fachlich aus

- **Kopf:** Titel Abnahmen / Acceptance, Badge „Erste Version“, Einleitungstext, Link zurück zu `…/work`.
- **Projektkontext:** Code, Name, Betriebsstatus (aktiv/inaktiv) aus der kanonischen Projektzeile.
- **Status:** Klarstellung, dass **keine** formalen Abnahmedatensätze in Easy_ERP gespeichert werden — Koordinations- und Orientierungsseite, keine Signatur-/Workflow-Engine.
- **Fachlicher Bezug:** Erläuterung, dass Abnahme hier die Bestätigung vereinbarter Liefergegenstände im Projektkontext meint, mit Verweis auf Arbeit/WBS/Commercials/Compliance als spätere oder parallele Tiefe.
- **Offene Punkte / Nächste Schritte:** Drei konkrete Leitpunkte für Organisation und Vorbereitung.
- **Voraussetzungen (später):** Hinweis auf mögliche spätere Evidenz/Checklisten/Logs — explizit **nicht** als rechtsverbindlicher Prozess in v1.

---

## 4. Was ist jetzt wirklich geschlossen

- **JSON `minimum_definition_of_done`:** Route erreichbar, nicht mehr nur `comingSoon`, `requireProjectsRead`, projektbezogener Kontext, erste fachliche Struktur, erweiterbar ohne Neubau der Seite.
- **Duplikat-Artefakt:** Entfernt (`page 2.tsx`).
- **ABN-05-01 … ABN-05-04** laut JSON (Seite, Lib-Helfer, Komponenten, Tests+i18n).

---

## 5. Was bleibt bewusst später

- Persistente Abnahme-Entitäten, Checklisten, Nachweise, unveränderliche Protokolle (**keine Migration** in diesem Block).
- Vollständiger abnahmereifer Prozess, Branchenformularsuite, Signatur-Integration (**`explicit_non_scope`** im JSON).
- Tiefe Datenbindung aus Arbeitspaketen/Aufgaben, sobald dort abnahmereife Daten existieren.
- Closure **06 ff.** laut Gesamt-Overview (Forecast/Ist, Reports, …) unberührt.

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Wurde die Abnahmen-Route wirklich von Placeholder auf reale erste Umsetzung gehoben? | **Ja** — inhaltliche Bereiche statt `common.comingSoon` als Hauptinhalt. |
| Wurde das Duplikat-Artefakt bereinigt oder technisch neutralisiert? | **Bereinigt** — Datei `page 2.tsx` **gelöscht**. |
| Welche echten Repo-Änderungen wurden vorgenommen? | Siehe Listen **`changed_files`**, **`new_files`**, **`deleted_files`** oben. |
| Was bleibt für spätere Vertiefung offen? | Siehe Liste **`remaining_later_items`** unten. |

---

## `final_decision_requirements.must_include_lists`

### `remaining_later_items`

- Formale Abnahme-Datenhaltung (DB/RLS) und Freigabe-Workflows.
- Signatur- und externe Integrationen.
- Branchenspezifische Formular-/Checklisten-Vollständigkeit.
- Automatische KPIs/Status aus echten Abnahme-Records (aktuell bewusst nicht angezeigt).
