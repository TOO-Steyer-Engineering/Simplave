# Finance + Projects — Kill-List Ultra (v3)

**Quelle:** `finance_projects_master_completion_audit_ultra_v3.json` (MUA-03)  
**Klassifikation:** `delete_candidate` | `merge_candidate` | `repair_before_close` | `exclude_from_done_claim` | `defer_explicitly` | `needs_decision`

Pflichtfelder je Zeile: `item`, `pfad`, `typ`, `problem`, `warum_fuer_done_claim_gefaehrlich`, `klassifikation`, `empfohlene_entscheidung`.

---

| item | pfad | typ | problem | warum_fuer_done_claim_gefaehrlich | klassifikation | empfohlene_entscheidung |
|------|------|-----|---------|-----------------------------------|----------------|-------------------------|
| Duplikat Page-Datei Abnahmen | `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx` | orphan_file | Ungültiger Next-App-Router-Segmentname; nahezu Duplikat von `page.tsx` | Täuscht zweite Implementierung vor; verwässert Integritäts- und Review-Story | **delete_candidate** | Diff; bei Gleichheit löschen (außerhalb Audit). |
| Abnahmen-Oberfläche | `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx` | placeholder | Nur `common.comingSoon` | Navigations-Eintrag wirkt „fertiger“ Workspace-Teil | **exclude_from_done_claim** (+ repair) | Implementieren oder bis dahin aus Done-Claim und ggf. Navigation nehmen. |
| Finance Partners-Stub | `src/app/(main)/dashboard/finance/partners/page.tsx` | thin_surface | Fast nur Gruppentext | Irreführender „Hub“-Eindruck | **needs_decision** | IA: Ausbau, Redirect oder explizite Stub-Kennzeichnung. |
| RLS-/Policy-Gesamtnachweis | `supabase/migrations/*.sql` (318 Dateien) | verification_debt | Keine Matrix in diesem Audit | Ohne Nachweis kein Ultra-Close für sicherheitsrelevante Surfaces | **repair_before_close** | Matrix bauen; Stichprobe reicht nicht für Done-Claim. |
| Steering-Delivery Produktion | `docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` + API `external-delivery/*` | ops_gap | Cron/Secrets/Remote-DB nicht belegt | „Fertig“ würde produktiven Mail/Digest-Fluss behaupten | **repair_before_close** | Go-Live-Dokus abarbeiten; Monitoring definieren. |
| Reports/Exports ohne Smoke | `src/app/(main)/dashboard/projects/reports/**`, diverse Finance `**/route.ts` | missing_smoke | Routen existieren, Nutzbarkeit nicht belegt | Done-Claim über „produktiv nutzbare“ Auswertungen falsch | **repair_before_close** | Mindest-Smoke pro kritische Route dokumentieren/ausführen. |
| Push-Kanal Steering | `docs/finance/FINANCE_STEERING_A12C_CHANNELS.md` (Push-Teil) + zugeh. Codepfade | stub | Kein produktiver Provider | Fälschlicher Kanal-Fertig-Claim | **defer_explicitly** | Aus Done-Claim ausnehmen bis Provider-Entscheid. |
| Parallele Forecast-/Ist-Bausteine | `ProjectBudgetVsActualCard.tsx` vs. Forecast-Seiten vs. `ProjectHoursForecastCommercialsCard.tsx` | architectural_parallel | Keine dokumentierte Single-KPI-Wahrheit über alles | „Alles verbunden“ ohne Produktdefinition überinterpretierbar | **needs_decision** | Produkt: Zielbild Einheit vs. bewusst getrennte Insights festlegen. |

---

## kill_list_hochprioritaer (JSON)

1. **RLS-Matrix** (gesamter Querschnitt).  
2. **Steering-Delivery Ops** (Remote/Cron/Mail).  
3. **`page 2.tsx`** + **Abnahmen**-Platzhalter.  
4. **Smoke** für Export/Report-Kernpfade.

---

**Seed-Typen:** `src/lib/finance/finance-projects-master-audit-ultra-scope.ts` → `FINANCE_PROJECTS_ULTRA_KILL_LIST_SEED`.
