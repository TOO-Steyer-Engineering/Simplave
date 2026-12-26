# Finance + Projects — Final Done Claim: Matrix (FDC-13-02)

**Quelle:** `finance_projects_closure_13_of_13_final_done_claim.json`.  
**Spalten:** exakt wie `required_matrix_columns`.  
**Status-Vokabular (`status_vocab`):** `done`, `mostly_done`, `done_with_operational_limit`, `bounded_later_scope`, `not_done`.

---

| block | status_now | evidence_basis | can_be_claimed_as_done | limitation | remaining_scope | notes |
|-------|------------|----------------|------------------------|------------|-----------------|-------|
| 01 RLS-/Policy-Matrix | mostly_done | `FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md`, TABLE, GAPS, `finance-projects-rls-policy-audit-scope.ts` | Ja — **im dokumentierten Audit- und Stichproben-Sinn** | Nicht jede `page.tsx` zeilenweise mit Policy verknüpft | Vollständige Surface↔Policy-Zuordnung für Rest-Fläche | Konservativ laut Audit §8 |
| 02 Steering Go-Live / Delivery | done_with_operational_limit | `FINANCE_STEERING_DELIVERY_GO_LIVE_CLOSURE.md`, Runbook, Check-Matrix | Ja — **im Repo- und Runbook-Sinn** | Remote/Cron/Secrets deploymentspezifisch | Betriebsnachweise in Zielumgebung | Kein Ersatz für Production-Operations-Signoff |
| 03 Reports/Exports Smoke | mostly_done | Smoke-Audit, Matrix, Gaplist, `finance-projects-reports-exports-smoke-scope.ts` | Ja — **für priorisierte Export-/Report-Pfade** | Nicht jeder Export einzeln E2E in 03 | Weitere Exporte iterativ / Staging | Closure 03 Scope |
| 04 Kill-List Hochpriorität | mostly_done | Closure + Decision Matrix + Scope-TS | Ja — **entscheidungsseitig / technisch wie dokumentiert** | „Ultra“-Master-Themen separat | `FINANCE_PROJECTS_MASTER_*` bei Bedarf | Overview JSON: entscheidungsseitig erledigt |
| 05 Abnahmen erste Umsetzung | done | `FINANCE_PROJECTS_ABNAHMEN_CLOSURE_05_SUMMARY.md` | Ja — **im definierten ersten Scope** | Keine komplette Abnahme-Produktfamilie | Erweiterungen außerhalb 05 | — |
| 06 Forecast-vs-Ist Zielbild | mostly_done | Target Model, Matrix, Bridge, Scope-TS | Ja — **fachlich/IA für getrennte Stränge** | Keine fusionierte Single-KPI über alle Stränge | Produkt-Tiefe außerhalb Zielbild | — |
| 07 Commercials IA | done | `FINANCE_PROJECTS_COMMERCIALS_IA_CLOSURE_07_SUMMARY.md` | Ja — **laut Summary-Umfang** | — | Feinschliff nur bei neuen Anforderungen | — |
| 08 Documents/Viewer/Registry | done | DVR-Closure + Summary + Scope-TS | Ja — **Hub + Klarstellungen + Registry** | Globaler Viewer nicht gefordert | Inbox/Operations-Tiefe separat | — |
| 09 Finance Partners | done | FPT-Closure + Matrix + Summary + Scope-TS | Ja — **Hub v1** | Keine Partner-Domäne | Spätere KPIs/Partner-Entität = Produktentscheid | — |
| 10 Regional/Currency | done | RC-Closure + Matrix + Summary + Scope-TS + Tests | Ja — **für adressierte Commercials-Pfade** | Keine neue FX-Engine | Multi-Currency-Tiefe / Portfolio | — |
| 11 Cross-Module Surface→Rechte | mostly_done | XRM-Closure + Matrix + Summary + Scope + Vitest | Ja — **für tabellierte Kern-Surfaces** | Nicht alle Pages | Rest-`page.tsx` / Actions | — |
| 12 E2E Core Flows Smoke | done_with_operational_limit | E2E-Smoke-Doku + Matrix + Summary + Vitest | Ja — **für 6 Kernflüsse im Vitest-Vertrag** | Kein Pflicht-Vollbrowser-Lauf hier | Playwright/Staging optional | Alle 6 Flows `passed` im Dokument |
