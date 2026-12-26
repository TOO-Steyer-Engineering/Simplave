# Finance + Projects — Cross-Module Surface → Rolle → Rechte: Matrix (XRM-11-02)

**Quelle:** `finance_projects_closure_11_of_13_cross_module_surface_role_rights_mapping.json`.  
**Spalten:** exakt wie `required_matrix_columns`.  
**Entscheidungsvokabular (`decision_vocab`):** `close_now`, `execute_now`, `stabilize_now`, `confirm_as_stable`, `defer_with_scope_label`, `needs_product_decision`, `not_in_current_scope`.

---

| surface_name | module_area | route_or_path | surface_type | entry_point | visible_to_role_context | guard_or_permission | action_or_export_context | data_or_policy_context | current_state | closure_readiness | decision | repo_action | notes |
|--------------|-------------|---------------|----------------|-------------|-------------------------|---------------------|--------------------------|-------------------------|---------------|---------------------|----------|-------------|-------|
| Finance Hub / Übersicht | finance | `/dashboard/finance` | page | Nav „Finance“ → Overview; `Routes.finance.root` | Authenticated; effektiv nutzbar mit `finance.read` \| `write` \| `manage` | `requireFinanceRead` in `finance/page.tsx` | KPI/Steering-Module laden serverseitig | Tenant-scoped Queries; RLS/Steering siehe Closure 01 | Guard + Datenpfad konsistent | high | confirm_as_stable | Keine Änderung XRM-11 | Redirect `/dashboard?error=forbidden` bei fehlendem Recht |
| Finance Steering Single View | finance | `/dashboard/finance/steering` | page | Nav Unterpunkte; direkter Link | wie oben | `requireFinanceRead` in `steering/page.tsx` | Filter, Snapshot, ggf. Benachrichtigungen | `finance_steering_*` Policies laut Closure 01 | Stichprobe in Audit genannt | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Finance Documents Hub | finance | `/dashboard/finance/documents` | page | FinanceSectionTree / Hub | wie oben | `requireFinanceRead` | Links zu Inbox, Registry, Core-Dokumenten | Read-only Hub; Dokument-RLS auf Detailrouten | Closure 08 abgeschlossen | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Finance Partners Hub | finance | `/dashboard/finance/partners` | page | FinanceSectionTree „Partners“ | wie oben | `requireFinanceRead` | Links Kunden/Lieferanten | Stammdaten-Routen separat gated | Closure 09 | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Open Items Liste | finance | `/dashboard/finance/open-items` | page | Finance-Root / Nav | wie oben | `requireFinanceRead` in `open-items/page.tsx` | Tabellenfilter, Links | Open-Items-Service / Forderungsdaten | Audit-Stichprobe | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Open Items CSV Export | finance | `/dashboard/finance/open-items/export.csv` | route (GET) | Export-Button / Deep-Link | wie oben | `requireAnyPermissionOr403` Finance-Keys | CSV-Download | Gleiche Datenbasis wie Liste; Auth 401/403 | Closure 03 / Audit | high | confirm_as_stable | Keine Änderung XRM-11 | Kein `page.tsx`-Guard; API-Gate zwingend |
| Payments CSV Export | finance | `/dashboard/finance/payments/export.csv` | route (GET) | Deep-Link / Export | wie oben | `requireAnyPermissionOr403` Finance-Keys | CSV `finance_payments` | RLS auf Tabelle (Closure 01 Umfeld) | Analog Open Items Export | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Budget vs. Actual | cross | `/dashboard/finance/budget-vs-actual` | page | Link von Projects Commercials (`Routes.finance.budgetVsActual?projectId=`) | Benutzer braucht **Finance**-Leserecht auf Zielseite | `requireFinanceRead` in `budget-vs-actual/page.tsx` | Lesen/Filter Projektparameter | Plan-/Rechnungsdaten tenant-scoped | Cross-Modul-Journey klar zweistufig | high | confirm_as_stable | Keine Änderung XRM-11 | Projects-Seite allein ersetzt nicht Finance-Gate |
| Finance Section Tree | finance | `FinanceSectionTree.tsx` (unter `/dashboard/finance/*`) | navigation | Layout-Einbindung | Nav-Eintrag sichtbar gemäß `layout.tsx` (Modul sichtbar) | **Kein** Tree-eigener Permission-RPC | Klick → Ziel-`page.tsx` | — | Zielrouten tragen Guards | medium | stabilize_now | Keine Änderung XRM-11 | Sichtbarkeit ≠ Zugriff: immer Zielroute prüfen |
| Projects Hub Root | projects | `/dashboard/projects` | page | Nav „Projects“ | `projects.read` \| `write` \| `manage` | `requireProjectsRead` in `projects/page.tsx` | KPI-Karten, Listen | `projects`, `project_recent_views`, … tenant-scoped | Audit-Stichprobe | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Project Commercials | projects | `/dashboard/projects/[projectId]/commercials` | page | Project-Detail-Nav | wie oben | `requireProjectsRead` in `commercials/page.tsx` | FPTRM1-Read-Model, Forecast-Karten, Links zu Finance | `finance_invoices` / `finance_invoice_project_approvals` RLS FPTRM1 (Closure 01) | Closure 05/07/10 | high | confirm_as_stable | Keine Änderung XRM-11 | Finance-Links erfordern zusätzlich Finance-Recht |
| Projekt Abnahmen | projects | `/dashboard/projects/[projectId]/work/abnahmen` | page | Project Work → Abnahmen | wie oben | `requireProjectsRead` | Read-only Workbench | Read-Model + tenant | Closure 05 | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| requireFinanceRead (Helfer) | finance | `src/lib/permissions/requirePermission.ts` | guard helper | importiert in Finance-Pages | RPC `has_permission` Keys `finance.read` \| `write` \| `manage` | zentrale Implementierung | redirect wenn false | — | Kanonisch | high | confirm_as_stable | Keine Änderung XRM-11 | Dev-Bypass dokumentiert in Helper |
| requireProjectsRead (Helfer) | projects | `src/lib/permissions/requirePermission.ts` | guard helper | importiert in Projects-Pages | RPC Keys `projects.read` \| `write` \| `manage` | zentrale Implementierung | redirect wenn false | — | Kanonisch | high | confirm_as_stable | Keine Änderung XRM-11 | — |
| Alle übrigen Finance-/Projects-Pages | cross | `**/dashboard/finance/**/page.tsx`, `**/dashboard/projects/**/page.tsx` | page (Menge) | diverse | rollenabhängig | i. d. R. `requireFinanceRead` / `requireProjectsRead` / Spezial (z. B. `finance.manage`) | diverse | diverse Tabellen | nicht Zeile-für-Zeile in XRM-11 | low | defer_with_scope_label | Nachziehen in Closure 12 / fortlaufend | Explizit kein „vollständig geschlossen“-Anspruch |

---

## `decision_vocab` — Verwendung in dieser Matrix

| Vokabel | Vorkommen |
|---------|-----------|
| `confirm_as_stable` | Alle Zeilen mit **high** readiness außer Gesamt-Menge |
| `stabilize_now` | Finance Section Tree (Nav vs. Guard-Klarstellung dokumentiert) |
| `defer_with_scope_label` | Gesamt-Page-Fläche |
| `close_now` / `execute_now` / `needs_product_decision` / `not_in_current_scope` | — (nicht benötigt für diese Zeilen) |
