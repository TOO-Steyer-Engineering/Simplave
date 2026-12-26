# Finance + Projects — Post-Closure 03b: Reports/Exports — Remaining Gaps Closure

**Quelle:** `finance_projects_postclosure_03b_reports_exports_remaining_gaps_closure.json`  
**Ziel:** Die drei explizit aus 03a verbleibenden Restpunkte schließen oder sauber final begrenzen — ohne Migration, ohne neue Reporting-Architektur.

---

## 1. Executive Summary

Alle drei JSON-Pflichtpunkte (**RPT-03B-01** Vendor-Pfad, **RPT-03B-02** PDF-Permissions, **RPT-03B-03** runtime-naher Smoke) wurden **aktiv** bearbeitet. **RPT-03B-01** und **RPT-03B-02** sind im Repo **vollständig geschlossen**. **RPT-03B-03** ist mit einem **ausgeführten** Vitest-Nachweis (HTTP-308- und `Location`-Header über direkten Handler-Aufruf) als **`passed`** bewertet; ein **vollständiger Browser-Download mit Session** bleibt **umgebungsabhängig** und in der Agentenumgebung nicht ausgeführt (siehe Matrix `limitation`).

---

## 2. Verbleibende Restpunkte aus 03a

1. **Vendor-Run-Pfad:** JSON-/Doku-Pfad `…/vendor-payment-runs/…` vs. produktiv `…/finance-core-vendor-payment-runs/…` (03a-Matrix: `partial`).  
2. **Invoice-PDF:** Fehlendes explizites Finance-Permission-Gate in `export.pdf/route.ts` (03a: `partial`).  
3. **Runtime-Smoke:** Kein zusätzlicher Nachweis mit laufendem Server / echtem Download in 03a.

---

## 3. Durchgeführte Schließschritte

| ID | Maßnahme |
|----|----------|
| RPT-03B-01 | Alias unter `src/app/(main)/dashboard/finance/vendor-payment-runs/`: Hub- und Detail-`redirect()`; `export.json`/`export.xml` mit **308** auf kanonische Pfade. In `routes.ts`: `vendorPaymentRunsAlias`, `vendorPaymentRunAlias`. |
| RPT-03B-02 | In `export.pdf/route.ts`: nach Session-Check **`requireAnyPermissionOr403`** mit `finance.read` \| `finance.write` \| `finance.manage` wie bei Rechnungs-CSV-Exporten. |
| RPT-03B-03 | Neuer Vitest: `GET` der Alias-Export-Routen mit synthetischem `Request`; Erwartung **308** und `Location` auf `finance-core-vendor-payment-runs/…/export.{json,xml}`. |

---

## 4. Remaining-Gaps-Matrix

Vollständige Tabelle: [`FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_MATRIX.md`](./FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_MATRIX.md).

---

## 5. Kleine Fixes oder Endentscheidungen

- **RPT-03B-02:** Endentscheidung **Code-Parität** (kein reines „by design“-Dokument ohne Gate).  
- **RPT-03B-01:** technische Harmonisierung per **Redirect-Alias**, keine Navigations-Umstellung der Kanon-URLs.

---

## 6. Verbleibende echte Grenzen

- Authentifizierter **End-to-End-Download** (Browser oder `curl` mit gültiger Session) gegen **`next start`/`next dev`** wurde hier **nicht** ausgeführt.  
- Optional später: CI-Smoke mit `SMOKE_BASE_URL` und Cookies.

---

## 7. Fortschritt gegenüber 03 und 03a

- **Gegenüber 03a:** Alle drei benannten Restpunkte sind bearbeitet; zwei durch **produktiven Repo-Fix**, einer durch **ausführbaren Test** mit dokumentierter Umgebungsgrenze.  
- **Gegenüber Closure 03 (Reports/Exports):** Der Bereich ist **deutlich näher an „done“**; verbleibende Lücke ist primär **betrieblicher Voll-Smoke**, nicht strukturelle Guards oder Pfad-Chaos.

---

## 8. Ehrliches Abschlussurteil für 03b

**Closure 03 (Reports/Exports) nach 03b:** **`done_with_limitations`** — alle strukturellen und dokumentierten 03a-Restpunkte sind adressiert; **voller produktiver Runtime-Download-Smoke** ist **nicht** Gegenstand des erbrachten Nachweises und bleibt optional für Umgebungen mit laufender App und Auth.

Registry: `src/lib/finance/finance-projects-reports-exports-remaining-gaps-closure-scope.ts`.
