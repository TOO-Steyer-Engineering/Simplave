# Finance + Projects — 11a Cross-Module Rights Deepening — Kurzsummary

## changed_files

- `src/lib/routes.ts` — `receivablesAnalyticsAlias`

## new_files

- `src/app/(main)/dashboard/finance/receivables-analytics/page.tsx`
- `src/lib/finance/finance-projects-cross-module-rights-deepening-scope.ts`
- `src/lib/finance/__tests__/finance-projects-cross-module-rights-deepening.test.ts`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING.md`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_SUMMARY.md` (diese Datei)

## closed_now

- XRM-11A-01 — Fünf Finance-Ziele inkl. Alias `/dashboard/finance/receivables-analytics` (Matrix + Tests + Registry)
- XRM-11A-02 — Sieben Projects-Reports-Ziele (Hub, drei Server-Pages, drei Plus-Layouts)
- XRM-11A-03 — Vier benannte CTA-/Jump-Journeys mit Guard-/Link-Nachweis in Vitest

## partial_items

- Receivables-Analytics **kanonische** Seite: zusätzliches **`requireAddonAccess("finance_plus")`** neben `requireFinanceRead` (in Matrix als `result: partial` mit Begründung „Plus-Schicht“)

## failed_items

- keine

## remaining_later_items

- Vollständige Inventur aller übrigen `**/dashboard/finance/**` und `**/dashboard/projects/**` Pages (explizit nicht Ziel von 11a)
- Optional: Runtime-Smokes mit echten Rollen-Logins in CI

---

## final_decision_requirements.must_answer

1. **Welche zusätzlichen Surface-/Journey-Gruppen wurden vertieft und geschlossen?**  
   XRM-11A-01, XRM-11A-02, XRM-11A-03 — siehe `closed_now`.

2. **Welche echten Repo-Änderungen waren nötig?**  
   Alias-Route Receivables, `Routes`-Konstante, Registry, Tests, drei Markdown-Deliverables.

3. **Welche Restpunkte bleiben trotz 11a begrenzt offen?**  
   Gesamt-Seitenfläche ohne Zeilenmatrix; Plus-Addon-Erwartung auf Receivables-Analytics; keine Rollen-Live-Stichproben in diesem Lauf.

4. **Ist Closure 11 nach 11a done, done_with_limitations oder weiterhin mostly_done?**  
   **`done_with_limitations`** (siehe Hauptdokument Abschnitt 8).

---

## must_include_lists

- `changed_files` — siehe oben  
- `new_files` — siehe oben  
- `closed_now` — siehe oben  
- `partial_items` — siehe oben  
- `failed_items` — siehe oben  
- `remaining_later_items` — siehe oben  

## Einordnung 11 nach 11a

Der **mostly_done**-Charakter von Closure 11 wird durch **messbare Erweiterung** (Matrix, Registry, Vitest, ein Pfad-Alias) deutlich reduziert; vollständiger „done“-Anspruch auf alle App-Seiten bleibt ausgeschlossen (wie in Closure 11).
