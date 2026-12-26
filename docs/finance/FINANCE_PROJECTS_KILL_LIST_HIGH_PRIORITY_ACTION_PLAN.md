# Finance + Projects — Kill-List Hochpriorität: Aktionsplan (KLC-04-04)

**Quelle:** `finance_projects_closure_04_of_13_kill_list_high_priority_cleanup.json` (Deliverable KLC-04-04).  
**Implementationsmodus:** `no_unapproved_productive_changes` — Reihenfolge beschreibt **genehmigte** nächste Schritte, keine stillen Repo-Änderungen aus diesem Block.

## Reihenfolge (konkret)

1. **Entscheidung `page 2.tsx` umsetzen (nach Freigabe):** Einzel-PR, der ausschließlich `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx` entfernt; CI/Review gegen `page.tsx` als kanonische Route.
2. **Export-UI (Closure-03-Altlast, nach IA-Freigabe):** In einem zweiten PR: sichtbare Einstiege für Invoice- und Customer-CSV-Exporte gemäß Fixlist; anschließend Smoke-Einträge aus Closure 03 ausführen und protokollieren.
3. **Parallel zu (2) — keine Blockierung, aber getrennte Ownership:** Smoke-Ausführung für Reports/Exports-Katalog (Verweis Closure 03), falls noch nicht erledigt; Ergebnis in bestehende Smoke-/Gap-Doku zurückschreiben.
4. **Punkt 05 vorbereiten:** Abnahmen — Workshop/Spec: Datenmodell light, Statusmodell, Verknüpfung zu Arbeitspaketen; erst danach Code in Closure 05.
5. **Punkt 06 vorbereiten:** Forecast vs. Ist — Entscheidung „Single KPI truth“; danach UI-Konsolidierung planen (kein Merge in Block 04).
6. **Punkt 09 vorbereiten:** Finance Partners — Produktentscheid Stub vs. Hub vs. explizites Coming-Soon mit Warnhinweis; danach PR.
7. **Nicht in Block 04:** RLS-Gesamtnachweis und Steering-Betrieb nur **fortführen** in ihren Tracks (Labels gesetzt in Matrix); Push-Stub nur dokumentieren/kennzeichnen bis A12c-Reife.

## Übergabe Punkt 05 vs. 06 (explizit)

| Thema | Ziel-Closure |
|--------|----------------|
| Abnahmen fachlich + technisch nach Placeholder | **05** |
| Forecast/Ist/KPI-Zielbild | **06** |
| Finance Partners Stub-Produkt | **09** (laut Overview) |

## Abhängigkeiten

- Closure **01–03** laut JSON als **erledigt** vorausgesetzt; Block 04 baut darauf nur für **Klassifikation** und **konkrete nächste PRs** auf, ohne neue Kill-List-Wahrheit zu erfinden.
