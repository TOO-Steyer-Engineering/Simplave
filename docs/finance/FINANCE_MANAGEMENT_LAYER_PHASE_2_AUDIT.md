# Finance Management Layer Phase 2 — Repo-Audit (Vorbereitung)

**Version:** 2026-03-26  
**Modus:** Nur Audit — **keine Implementierung** (vgl. `finance_management_layer_phase_2_audit.json`).  
**Projekt:** Easy_ERP  

**Quellen (Doku):** [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md), [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md), [RECEIVABLES_VS_LIABILITIES_PHASE_2.md](./RECEIVABLES_VS_LIABILITIES_PHASE_2.md), [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md), [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md).

---

## 1. Executive Summary

**Ist ein Finance Management Layer Phase 2 derzeit „startklar“ als neue verdichtete Einstiegs-/Übersichtsebene?**

**Antwort: Nein — nicht als zusätzliche implementierte Management-Schicht.**  
**Readiness: Hoch für eine **konzeptionelle** und **navigationsbasierte** Vorbereitung:** Die wichtigsten Einstiege sind bereits **priorisiert** im Vertikalbaum („Finanzkern“), mit fester Reihenfolge in Code (`FINANCE_VERTICAL_CORE_ORDER`) und klaren **Scope-Grenzen** pro Modul (kein Netto, kein Forecast, asymmetrische Vergleiche).

Ein **zusätzlicher** „Management Layer“ als **eine** neue Seite, die alle KPIs **ohne** die dokumentierten Grenzen verdichtet, wäre **fachlich riskant** — die Module sind **absichtlich modular** und teilweise **asymmetrisch** (`CENTRAL_STEERING_PHASE_1.md`, `CASH_IN_VS_CASH_OUT_PHASE_2.md`, `FINANCE_TREND_COMPARISON_FOUNDATION.md`).

**Empfehlung für den nächsten Block:** Gemäß JSON **`if_not_ready`**: zuerst ein **Gap-/Foundation-JSON** (Ziel-IA, erlaubte Verdichtung, verbotene KPI-Kombinationen, welche Karten nur Verlinkung bleiben), **bevor** ein Implementierungs-JSON „Finance Management Layer Phase 2“.

**Foundation-Code (Gap-Closure-Bundle):** [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md), `src/lib/finance/finance-management-layer-foundation.ts` — Verdichtungs-`Intent`, Verbots-IDs, Modulrollen, Filterrollen; **kein** neuer Management-Screen.

**Implementierungs-JSON (Foundation-Stufe, kein End-UI):** `finance_management_layer_phase_2_foundation_implementation.json` v1.0.0 — **`MANAGEMENT_ROLE_SURFACE_RULES`** / **`managementModuleSurfaceDescriptor`** (Top-Level nur für Hub-Kandidaten; Phase-2-Vergleiche sekundär mit Boundaries), **`evaluateManagementCondensationIntent`** (u. a. kein Zusammenlegen von Phase-2 zu einer Management-Gesamtwahrheit; keine **prohibited**-Konzept-Headlines), **`evaluateManagementFilterContextClaim`** (keine Pseudo-Globalität für `customer`/`vendor`/…), **`MANAGEMENT_NAVIGATION_IA_PRINCIPLES`**, Einstiegsreihenfolge gekoppelt an **`FINANCE_VERTICAL_CORE_ORDER`** (`finance-core-nav.ts`).

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Welche Module managementtauglich? | **Central Steering** (modular, Callouts), **Trend & Vergleich** (Hub mit Grenztexten), **RvL Phase 2**, **Cash-In vs Cash-Out Phase 2** — jeweils mit **expliziten Ausschlüssen** (kein Netto/Forecast). **Finanzübersicht** (`/dashboard/finance`) mit KPI-Leiste + Cash-In-Trend + Detailmodulen. |
| Kern vs. Spezial? | **Kern (Nav „Finanzkern“):** Reihenfolge `finance-core-nav.ts`: Central Steering → Trend/Vergleich → RvL Phase 2 → Cash Phase 2 → Übersicht. **Spezial/Operativ:** Vertrieb-Liste (Angebote, Rechnungen, Open Items, AP, …) im selben Baum unter „Vertrieb“. |
| Metriken für Top-Level? | **Stabil mit Boundaries:** modulare KPIs auf Central Steering und Übersicht; **Vergleiche** nur auf **eigenen** Phase-2-Seiten mit Warnung — **nicht** als eine Gesamtwahrheit. |
| Navigation / IA? | **`FinanceSectionTree.tsx`:** zwei `VerticalTreeNav`-Blöcke (Finanzkern + Vertrieb) für `salesPaths`; **`FINANCE_VERTICAL_CORE_ORDER`** als kanonische Kern-Reihenfolge. |
| Filter global vs. modul? | **`finance-trend-comparison-foundation.ts`** `filterSurfaceRole` / `filterModuleDomains`: `as_of` / `movement_window` → global koordinierbar; Kunde/Lieferant etc. → **modulbezogen** — Management-Layer darf **keine** Pseudo-Globalität erzwingen. |
| Drilldowns? | Bereits: Open Items, Payments, zentrale Steuerung, Phase-2-Routen, AP, Vendor Runs — siehe Abschnitt 9. |
| Basic vs. Plus? | **Basic:** Navigations-/Copy-Verdichtung, klare Labels, keine neuen aggregierten „Total“-KPIs über Domänen. **Plus:** erweiterte Management-Dashboards nur mit neuer fachlicher Regel. |
| Vorarbeiten? | Siehe Abschnitt 11. |

---

## 3. Repo-basierte Ist-Landkarte

| Artefakt | Rolle Management-Layer |
|----------|-------------------------|
| `src/lib/finance/finance-core-nav.ts` | **Kernreihenfolge** für Finanzkern-Einstiege |
| `src/app/(main)/dashboard/finance/FinanceSectionTree.tsx` | **IA:** Finanzkern vs. Vertrieb im Vertikalbaum |
| `src/app/(main)/dashboard/finance/central-steering/page.tsx` | Modulare Management-Übersicht Phase 1 |
| `src/app/(main)/dashboard/finance/trend-comparison/page.tsx` | Trend-/Vergleichs-Hub |
| `src/app/(main)/dashboard/finance/cash-in-vs-cash-out-phase-2/page.tsx` | Spezialvergleich Bewegung |
| `src/app/(main)/dashboard/finance/receivables-vs-liabilities-phase-2/page.tsx` | Spezialvergleich Bestand |
| `src/app/(main)/dashboard/finance/page.tsx` | Finanzübersicht mit KPI + Trend + Detailmodulen |
| `src/lib/finance/finance-trend-comparison-foundation.ts` | Regeln zu Filtern, Metrikvergleich, **keine** Netto-/Forecast-Logik |

---

## 4. Inventar managementrelevanter Module (fml_01)

| Modul / Route | Rolle | Zweck | Reifegrad | Repo-Beleg |
|---------------|-------|-------|-----------|------------|
| Central Steering | `management_entry_candidate` | Modulare KPI-Blöcke AR/AP/Cash/Spesen | Hoch — Grenzen in UI/Doku | `central-steering/page.tsx`, `CENTRAL_STEERING_PHASE_1.md` |
| Trend & Vergleich | `management_entry_candidate` | Trend Cash-In + Fenster-Vergleich + Links Phase 2 | Hoch — Foundation | `trend-comparison/page.tsx`, `FINANCE_TREND_COMPARISON_PANEL.md` |
| RvL Phase 2 | `comparison_specialist` | Bestand AR vs AP | Hoch — MC-/Aging-Hinweise | `RECEIVABLES_VS_LIABILITIES_PHASE_2.md` |
| Cash-In vs Cash-Out Phase 2 | `comparison_specialist` | Bewegungsvergleich | Hoch — asymmetrisch | `CASH_IN_VS_CASH_OUT_PHASE_2.md` |
| Finanzübersicht (`/finance`) | `management_entry_candidate` | KPI-Leiste, Filter, Trendpanel, Drilldown-Module | Hoch | `finance/page.tsx` |
| AP Liabilities Steering | `operational_drilldown` / Spezial | AP-Fokus | Mittel | Route `apLiabilitiesSteering` |
| Open Items, Payments, Rechnungen, … | `operational_drilldown` | Listen/Workflows | Hoch | `Routes.finance.*` |
| Trend-/Comparison-Foundation | `foundation_support` | Guards, keine UI | Hoch | `finance-trend-comparison-foundation.ts` |

---

## 5. Management-Readiness-Matrix (fml_02)

| Modul / Bereich | Management-Tauglichkeit | Grenzen | Vorarbeit für „Layer 2“ |
|-----------------|-------------------------|---------|-------------------------|
| Central Steering | **Hoch** | Kein Netto-Liquiditäts-KPI; modulare Quellen | Nur Verlinkung/Teaser, keine Vermischung |
| Trend-Hub | **Hoch** | Kein Forecast; Cash-In-Trend vs. Phase-2-Fenster getrennt | Labels beibehalten |
| RvL / Cash Phase 2 | **Hoch (Spezial)** | Keine Netto-/WC-KPIs | Im Management nur **Einstieg**, nicht „alles in einer Zahl“ |
| Finanzübersicht | **Hoch** | Datenhinweis Open-Items-Pfad | KPI-Kacheln nicht als Konzern-Cash interpretieren |
| Vertrieb-Nav (Angebote …) | **Operativ** | Nicht Management-Konsolidierung | Außerhalb „verdichteter“ Cash-Sicht |

**Risiko Überverdichtung:** Eine neue Seite, die **Summen über AR+AP+Cash** ohne die bestehenden Warnungen zusammenfasst, würde der **Foundation** und Phase-2-Dokumentation **widersprechen**.

---

## 6. IA-/Navigationsoptionen (fml_03)

| IA-Variante | Vorteile | Risiken | Repo-Kontext |
|-------------|----------|---------|--------------|
| **A — Status quo verfeinern** | Keine neue Route; bestehende Reihenfolge `FINANCE_VERTICAL_CORE_ORDER` + Copy/Subline | Begrenzte „eine Seite alles“-Wirkung | Bereits umgesetzt |
| **B — `/finance` als primärer Management-Einstieg** | KPI-Leiste + Trend bereits dort | Überlappt mit Central Steering; Nutzer müssen zwei Einstiege verstehen | `finance/page.tsx` |
| **C — Neue Route „Management“ oberhalb** | Starke Marke „Management“ | Hohes Risiko neuer Gesamt-KPIs; nicht im Repo | Nur konzeptionell |
| **D — Central Steering als alleiniger Management-Kopf** | Bereits „Steuerung“-Fokus | Trend-Hub und Phase-2 sitzen **neben** ihm im Nav — bereits bewusst getrennt | `FinanceSectionTree` |

**Empfehlung (Audit):** Varianten **A** oder **B** mit **strikter** Übernahme der **Grenztexte**; **C** nur mit Gap-JSON zu erlaubten Kacheln.

---

## 7. Priorisierung KPI-/Panel-Kandidaten (fml_04)

| Kandidat | Rolle | Begründung |
|----------|-------|------------|
| **Top-Level** | Verweise zu Central Steering, Trend-Hub, Finanzübersicht | Bereits management-orientiert, dokumentiert |
| **Sekundär** | Phase-2-Vergleiche (RvL, Cash) | Spezialisiert — **nicht** in eine Gesamtzahl pressen |
| **Tertiär / Operativ** | Open Items, Payments, AP-Listen | Drilldown, keine Management-Gesamtwahrheit |
| **Nicht Top-Level ohne Vorarbeit** | Netto-Liquidität, WC, Coverage | Explizit ausgeschlossen in mehreren Docs |

---

## 8. Filter- und Kontext-Readiness (fml_05)

| Filter / Kontext | Global auf Management-Ebene? | Risiko | Modulbezug |
|------------------|-------------------------------|--------|------------|
| **Zeitraum / Bewegungsfenster** (`procFrom`/`procTo`, Trend `from`/`to`) | **Ja** — wenn gleiche Semantik wie Central Steering / Trend | Asymmetrie Cash-In vs Cash-Out | Phase-2-kompatibel |
| **Stichtag `asOf`** | **Ja** für Bestands-KPIs | AP/AR unterschiedliche Semantik | Central Steering, RvL |
| **Kunde (Receivables)** | **Nein** als „globaler Finance-Filter“ | Nur AR/Cash-In-Pfad | `filterModuleDomains` → `ar`, `cash_in` |
| **Lieferant / AP-Status** | **Nein** pseudo-global | Nur AP | Foundation |
| **Legal Entity** | Teilbar je nach Seite | MC-Kontext | AP-Steering |

---

## 9. Operative Drilldown-Ziele (fml_06)

| Karte / Panel-Kontext | Zielroute (Beispiele) | Reifegrad | Lücke |
|------------------------|------------------------|-----------|-------|
| Open Items KPIs | `Routes.finance.openItems` | Hoch | — |
| Zahlungseingänge | `Routes.finance.payments` | Hoch | — |
| Central Steering Module | intern + Links | Hoch | — |
| RvL | `receivablesVsLiabilitiesPhase2` | Hoch | — |
| Cash Phase 2 | `cashInVsCashOutPhase2` | Hoch | — |
| Vendor / Spesen | `vendorPaymentRuns`, `expenseReceipts` | Hoch | — |

---

## 10. Basic-vs-Plus-Scope (fml_07)

| Stufe | Inhalt |
|-------|--------|
| **Basic / Muss (später)** | IA-Texte, Reihenfolge, einheitliche „Grenzen“-Komponente auf einer optionalen Einstiegsseite; **keine** neuen aggregierten Domänen-KPIs |
| **Später / optional** | Stärkere Personalisierung der Kachelreihenfolge (ohne Saved Views aus Audit-Scope zu verletzen — prüfen) |
| **Plus** | Konzern-Management, Forecast, Ratio — **nicht** aus aktuellem Finance-Kern ohne neue Regeln |

---

## 11. Priorisierte Vorarbeiten (fml_08)

| Priorität | Vorarbeit |
|-----------|-----------|
| **Must-have** | Schriftliche **Zieldefinition** „Management Layer 2“: nur Navigation/Verdichtung vs. neue KPIs |
| **Must-have** | **Verbot** explizit halten: kein Netto, kein WC, kein Forecast (wie bestehende Module) |
| **Wichtig** | Abgleich **`CENTRAL_STEERING_PHASE_1.md`** Nav-Text mit **`FINANCE_VERTICAL_CORE_ORDER`** (aktuell: Trend & RvL vor Übersicht im Kern) |
| **Wichtig** | Nutzer-Test: Verwechslung Central Steering vs. Finanzübersicht vs. Trend-Hub |
| **Später/Plus** | Rolle **`/finance`** vs. **`/central-steering`** klarer benennen oder zusammenführen — Produktentscheid |

---

## 12. Empfehlung für den nächsten Block

1. **`if_not_ready`:** Gap-/Foundation-JSON mit erlaubter Verdichtung, Nav-Zielbild, verbotenen Metriken und Referenz auf `finance-trend-comparison-foundation.ts`.  
2. Danach ggf. Implementierungs-JSON „Finance Management Layer Phase 2“.  
3. **Nice-to-have:** Modulreihenfolge auf einer späteren Einstiegsseite analog **`FINANCE_VERTICAL_CORE_ORDER`** — bereits sinnvolle Reihenfolge (Steuerung → Trend → Spezialvergleiche → Übersicht).

---

## Referenzen (Repo)

- `src/lib/finance/finance-core-nav.ts` — `FINANCE_VERTICAL_CORE_ORDER`
- `src/app/(main)/dashboard/finance/FinanceSectionTree.tsx`
- `docs/finance/CENTRAL_STEERING_PHASE_1.md`
- `docs/finance/FINANCE_TREND_COMPARISON_FOUNDATION.md` — Filterrollen, Vergleichsgrenzen
- `src/lib/routes.ts` — `Routes.finance.*`
