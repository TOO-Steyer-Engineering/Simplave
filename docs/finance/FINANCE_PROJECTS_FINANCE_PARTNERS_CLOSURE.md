# Finance + Projects — Finance Partners Stub: Closure-Hauptdokument (FPT-09-01)

**Quelle:** `finance_projects_closure_09_of_13_finance_partners_stub_resolution.json` (Deliverable FPT-09-01).  
**Modus:** `decide_now_execute_where_ready` / `allowed_productive_changes: true` (ohne Migration, keine neue globale Partner-Domäne).  
**Registry:** `src/lib/finance/finance-projects-finance-partners-closure-scope.ts`.

---

## 1. Executive Summary

Die Route **`/dashboard/finance/partners`** war ein **dünner Stub** (nur Gruppenbeschreibungstext ohne Gate und ohne Orientierung). In diesem Block wurde **entschieden:** Im vorliegenden Repo-Stand ist ein **kleiner ehrlicher Hub** mit **Finance-Lese-Gate**, **klaren CTAs** zu **Kunden** und **Lieferanten** sowie **sichtbarer Scope-Kennzeichnung** („Hub v1“) die passende Lösung — **analog** zu den bereits geschlossenen Finance-Hub-Mustern (z. B. Documents). **Nicht** gewählt wurden Redirect-only oder eine künstliche neue Partner-Architektur. **Umgesetzt** wurden Seite, **i18n** in allen acht Locales, **typisierte Registry**, **Vitest** und die **Markdown-Deliverables** FPT-09-02 und FPT-09-04.

---

## 2. Problemabgrenzung

- **Im Scope:** Inhalt und Erwartbarkeit der Seite `finance/partners`, Abgleich mit **Navigation** (`Routes.finance.*`, Section Tree), **keine** neuen Datenmodelle oder Migrationen.
- **Nicht im Scope:** Globale Partner-Domäne, neue Kernfeatures jenseits von Hub/Klarstellung/Links, Audit-only ohne Umsetzung.
- **Abgrenzung:** Operative Tiefe von Kunden- und Lieferanten-Seiten bleibt auf den **bestehenden** Routen; der Partners-Hub **dupliziert** keine Stammdaten.

---

## 3. Bestehende Partner-/Hub-Bausteine

| Baustein | Kurzbeschreibung |
|----------|------------------|
| `finance/partners/page.tsx` | Vorher: Stub; nachher: gated Hub mit Links und Callouts. |
| `FinanceSectionTree.tsx` | Gruppe „Partners“ mit partners / customers / vendors. |
| `Routes.finance.partners`, `customers`, `vendors` | Stabile Pfade; Lieferanten über `finance-core-vendors`. |
| `finance/documents/page.tsx` (Referenz) | Hub-Muster: Gate, Kacheln, Callouts, i18n-Block. |

---

## 4. Decision-Matrix

Vollständige Tabelle mit den vom JSON geforderten Spalten: **`docs/finance/FINANCE_PROJECTS_FINANCE_PARTNERS_DECISION_MATRIX.md`**.

---

## 5. Direkt geschlossene oder umgesetzte Punkte

- **Partners-Seite:** von Stub zu **belastbarem Mini-Hub** mit `requireFinanceRead`, **Kacheln** zu Kunden/Lieferanten, **Callout** zur fachlichen Einordnung, **Badge** zur Scope-Klarstellung, **Hinweis** zur Sidebar-Struktur.
- **i18n:** neuer Block `finance.partnersHub.*` in **de, en, es, fr, it, nl, pl, ru**.
- **Nachweise:** Registry-TS + Vitest + drei Markdown-Dateien inkl. Matrix und Summary.

---

## 6. Bewusst spätere oder ausgelagerte Punkte

- **Gemeinsame „Partner“-Entität** über Kunde/Lieferant hinaus: **needs_product_decision** / außerhalb aktuellen Scopes (JSON `must_not`: keine neue globale Partner-Domäne).
- **Weiterführende KPIs oder Übersichten** auf `/partners`: nicht Teil dieses Blocks.
- **Redirect** von `/partners` auf genau eine Stammdatenroute: **nicht** gewählt (semantischer Partners-Einstieg bleibt sinnvoll mit zwei CTAs).

---

## 7. Auswirkung auf die bisherigen Audits

- Kill-List / Audit-Hinweise auf einen **irreführenden oder leeren** Partners-Stub werden **adressiert**: die Route hat **sichtbaren** Zweck und **ehrliche** Begrenzung.
- Die **operative** Wahrheit („Kunden und Lieferanten sind die tragenden Flächen“) ist **explizit** im UI und in der Doku verankert.

---

## 8. Ehrliches Abschlussurteil für diesen Block

- **Ja:** Die Finance-Partners-Route ist **nicht mehr** ein bloßer dünner Stub; es liegt eine **Repo-Umsetzung** vor, die zum **Finance-Navigations- und Hub-Muster** passt, **ohne** Migration und **ohne** neue Partner-Domäne.
- **Grenze:** Tiefe Stammdaten-Funktionen bleiben auf **customers** / **finance-core-vendors** — das ist **absichtlich** und im UI kommuniziert.

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Wurde die Finance-Partners-Seite jetzt ehrlich geschlossen oder sinnvoll umgebaut? | **Ja** — umgebaut zu einem **kleinen Hub** mit Gate, CTAs und Klarstellungen. |
| Welche echten Repo-Änderungen wurden vorgenommen? | Siehe **`FINANCE_PROJECTS_FINANCE_PARTNERS_CLOSURE_SUMMARY.md`** → `changed_files` / `new_files`. |
| Welche Lösung wurde gewählt: Hub, Redirect, Reduktion oder spätere Abgrenzung? | **Hub** (mit explizitem Scope-Label); Redirect und globale Partner-Domäne **nicht**. |
| Was bleibt bewusst später oder außerhalb des aktuellen Scopes? | Siehe Summary → `remaining_later_items`. |
