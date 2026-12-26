# Finance — Budget-vs-Ist / Planwerte / Szenarien — Phase-0-Alignment (FBAS0)

**Version:** 1.0  
**JSON:** `finance_budget_vs_actual_plan_scenarios_phase0_alignment` v1.0  
**Modus:** `alignment_only` — **kein** UI-Bau, **keine** neue Route, **keine** Migration, **kein** Implementierungs-JSON in diesem Schritt.

**Bezug:** [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md), [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md), [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md), [`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md), [`AP_LIABILITIES_STEERING_PHASE_1.md`](./AP_LIABILITIES_STEERING_PHASE_1.md), [`FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md`](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) (FPSL0 — Ist-/Eingangs- und Projekt-Quellen vor Soll-Ist), [`FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md`](./FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md) (FPIBAT0 — Finance/Projects-Boundary und Tracking/Freigabe-Zielbild)

---

## 1. Meta und Ziel

| Feld | Wert |
|------|------|
| **Projekt** | Easy_ERP |
| **Domäne** | finance (mit Querschnitt zu Projekten, wo repo-nah belegt) |
| **Subdomäne** | budget_vs_actual_plan_scenarios |
| **Phase** | FBAS0 |
| **Ziel** | Vor jeder Implementierung festlegen, was ein **erster belastbarer** Budget-vs-Ist-/Planwerte-/Szenarien-Kern sein **kann**, welche **Datenquellen** dafür im Repo **tatsächlich** vorhanden sind und was **ausdrücklich nicht** Teil einer Phase 1 wird. |

**Bevorzugte inhaltliche Richtung (JSON):** Zuerst ein **eng geschnittener** Alignment-Schritt — **ohne** Controlling-/BI-/Planning-Gesamtplattform und **ohne** stillen Einstieg in ein großes Planungsprodukt.

---

## 2. Kontext und Problemstellung

### 2.1 Kurzfassung

- Operative Finance-Kerne, der Steering-/Management-Layer (FSML) und der Forecast-/Expected-Cash-Flows-Kern (FFEC) sind **abgeschlossen** und in den jeweiligen Closure-/Alignment-Dokumenten begrenzt.
- Als nächster Reifegrad fehlt eine **saubere Sicht**, wie **geplante** oder **budgetierte** Größen den **tatsächlichen** Finance-Daten gegenübergestellt werden können — **ohne** ungeprüft in eine große Controlling-, Planungs-, Szenario- oder BI-Plattform zu kippen.

### 2.2 Warum jetzt

- Nach Gegenwart/Vergangenheitssicht und FFEC ist Plan-Ist-/Budget-Vergleich **fachlich naheliegend**, aber nur sinnvoll, wenn **repo-nah belastbare** Plan-/Budget-/Zielwertdaten oder klar definierbare Ausgangsmodelle existieren.
- Ohne sauberes Alignment droht hier **Scope-Explosion** (Planning-Implikation, Vermischung mit FFEC, Wiedereröffnung von FSML).

---

## 3. Alignment-Fragen (Beantwortung)

| Frage | Entscheidung (FBAS0) |
|-------|----------------------|
| Welche Form von Budget-vs-Ist oder Plan-vs-Ist ist im aktuellen Repo belastbar? | **Nur** dort, wo **konkrete** Soll-Größen und **stabile** Ist-Größen **belegbar** aus dem Repo ableitbar sind — nicht pauschal „Finanzbudget gesamt“. |
| Gibt es bereits tragfähige Budget-, Zielwert-, Forecast- oder Plan-Datenquellen für einen ersten Block? | **Kein** durchgängiges, **monetäres** Finance-Budget-/Planmodell im Kern-Finance-Bereich als belastbare Quelle nach aktuellem Repo-Prüfstand (siehe §7). |
| Soll der erste Block primär Vergleichslogik oder Planwert-Erfassung/Szenarien liefern? | **Primär Vergleichslogik** nur, wenn **Soll** bereits existiert; **keine** implizite Planwert-Erfassung ohne **eigenes** Phase-1-Implementierungs-JSON. |
| Wie eng muss die erste Phase sein? | **Sehr eng:** wenige Metriken oder Achsen, keine „Planning-Plattform“. |
| Welche Metriken wären für einen ersten Soll-Ist-Vergleich am stabilsten? | **Ist**-seitig: bereits in **Central Steering**, **Trend**, **AP/AR-Steering**, **Payments**, **Open Items** etablierte Aggregationen — **kein** neues KPI-Universum ohne Datengrundlage. |
| Was ist attraktiv, aber klar out of scope? | Vollständige Controlling-Suite, freie Szenario-Engine, Treasury-Liquiditätsplanung, globale BI, **Wiedereröffnung** des abgeschlossenen FSML-/FFEC-Kerns. |

---

## 4. Optionen A / B / C

### 4.1 Option A — Enger Budget-vs-Ist-Kern auf vorhandenen Plan-/Target-/Budget-Signalen

**Beschreibung:** Schmaler Vergleichskern nur dort, wo **repo-nahe** Plan-/Budget-/Zielwertdaten **belastbar genug** sind.

| Stärken | Risiken |
|---------|---------|
| Am ehesten kontrollierbar; geringstes Scope-Risiko | Planwerte im Repo können **lückenhaft** oder **nicht** im Finance-Kern verankert sein |
| Sauber als nächster Reifegrad nach Steering und FFEC positionierbar | Erster Kern kann sich **klein** erweisen |

### 4.2 Option B — Planwerte zuerst definieren, dann Budget-vs-Ist

**Beschreibung:** Zuerst eigenes Gewicht auf Datenmodell/Erfassung von Plan-/Budgetwerten, dann Vergleich.

| Stärken | Risiken |
|---------|---------|
| Langfristig fachlich sauber | Deutlich größerer Eingriff; hohes Risiko, sofort in ein **Planungsprodukt** abzudriften |
| | Für den **nächsten** Major-Block vermutlich **zu breit**, ohne vorherige Daten-Belege |

### 4.3 Option C — Szenario-/Controlling-/Planning-Layer

**Beschreibung:** Größerer Ausbau mit Szenarien, Varianten, tieferem Controlling.

| Stärken | Risiken |
|---------|---------|
| Strategisch stark wenn voll umgesetzt | Für aktuellen Reifegrad **klar zu groß**; BI/Planning/Treasury vermischt |
| | **Nicht** als nächster enger Major-Block geeignet |

---

## 5. Bevorzugte Richtung

| Feld | Wert |
|------|------|
| **Bevorzugte Option** | **A** |
| **Begründung** | Option A ist **repo-nah prüfbar** und kontrollierbar. Option B kann **später** folgen, wenn belastbare Planwerte noch fehlen. Option C ist aktuell **zu breit**. Der nächste Schritt soll **zuerst** klären, **wie viel** echter Vergleich tragfähig ist — **nicht** Planung implizit mitbauen. |

---

## 6. Phase-1-Scope-Vertrag (Vorläufig — nur nach positivem Daten-Beleg)

### 6.1 Basic / Core (nur falls repo-nah belastbar)

- Sehr enger Vergleich zwischen **Plan-/Ziel-/Budgetwerten** und **Ist**, **nur** wo beide Seiten **belegbar** sind.
- **Wenige** Kernmetriken oder eng definierte Vergleichsachsen.
- **Read-only** oder minimaler Scope, wenn Planwerte **bereits** vorhanden sind.
- **Klare Trennung** zwischen Vergleich und Planungserfassung.
- **Klare Kennzeichnung** von Datenherkunft und Grenzen.
- **Keine** Duplikation operativer oder Steering-/Forecast-Logik; **keine** Vermischung mit FFEC (Expected Cash Flows ≠ Budget).

### 6.2 Plus / später

- Umfangreichere Planwert-Erfassung, mehrdimensionale Szenarien, What-if, Versionierung von Budgets, erweiterte Abweichungsanalyse, Controlling-Kommentare, Multi-Entity-/Kostenstellen-Ausbau — nur mit **eigenem** Implementierungs-JSON.

### 6.3 Out of scope (Phase 1)

- Vollständige Planungsplattform, freie Szenario-Engine, Treasury-/Liquiditätsplanung, globale BI-/Analytics-Plattform.
- **Wiedereröffnung** von FSML oder FFEC.
- Governance-/Approval-/Compliance-Ausbau **in** diesem Strang.
- **Migrationen** oder neue Kernmodelle, solange das Alignment **nicht** belegt, dass sie fachlich zwingend sind.

---

## 7. Repo-nahe Quelleneinschätzung (FBAS0-02)

### 7.1 Was geprüft wurde

- Vorkommen von **Budget**, **Plan**, **Szenario**, **Soll-Ist** in `src/lib/finance`, Finance-Dokumentation, Migrationen (`finance`-Schema), Routen, Foundations.

### 7.2 Ergebnis (Stand FBAS0)

| Thema | Befund (repo-nah) |
|-------|-------------------|
| **Finance-Kern: monetäres Budget-/Planmodell** | **Keine** belastbare, durchgängige Tabelle oder Service-Schicht, die **unternehmensweite** Budget- oder Plan-Ist-Werte als **fachlich kanonische** „Soll“-Seite für den Finance-Kern bereitstellt. |
| **FFEC / Forecast-Foundation** | `finance-expected-forecast-foundation.ts`: `isForecastProperInProductScope()` → `false`; Konzeptlayer **`plan_budget_not_in_product`** für Expected-Nuance; **nicht** Budget-vs-Ist als Produktkern. |
| **FFEC Scope-Contract** | `finance-forecast-expected-cashflows-phase0-scope-contract.ts`: `budget_vs_actual_core` u. a. in **Out-of-Scope** für FFEC Phase 1; `budget_vs_actual_links` unter **Plus/später**. |
| **Steering / Management Layer** | `finance-steering-management-layer-phase0-scope-contract.ts`: `budget_vs_actual` unter **Plus/später** für FSML Phase 1. `finance-management-layer-foundation.ts`: `budget_vs_actual_headline` als **verbotenes** Top-Level-Management-Konzept (keine Headline-Wahrheit). |
| **Projekte: `budget_hours`** | `public.projects.budget_hours` (Migration `20260207220000_timetracking_projects_pension.sql`) — **Stunden**-Budget auf Projektebene, **nicht** automatisch ein Finance-Monetär-Budget. |
| **Projekte: UI-Platzhalter** | `src/app/.../projects/reports/budget-vs-ist/page.tsx` — **„Coming soon“**, keine Daten-/Vergleichslogik. `.../commercials/budget-forecast/page.tsx` — **„Coming soon“** (Plus-Badge). **Keine** belastbare Ist-/Plan-Datenpipeline in diesen Dateien. |
| **Szenarien im `finance`-Schema** | `finance.operation_scenario_profiles` / `operation_scenario_runs` (`20260315120000_operation_scenarios.sql`) — **Operational Load / Kapazität / SLA**-nahe Szenarien, **nicht** Finanzbudget-Szenarien; **nicht** ohne eigenes Alignment als Finance-Budget-Szenario-Block übernehmen. |

### 7.3 Antworten auf die Repo-Fragen (Kurz)

| Frage | Antwort |
|-------|---------|
| Welche repo-nahen Daten könnten heute als Planwert interpretiert werden? | **Projekt-Stundenbudget** (`budget_hours`) als **enges** Projekt-Artefakt; **kein** allgemeines Finance-Planwert-Modell im Kern nach aktuellem Stand. |
| Minimum an Plan-/Budget-Struktur im Finance-Kern? | **Nicht** in der Form, die einen **großen** Budget-vs-Ist-Block **ohne** zusätzliche Datenarbeit tragen würde — **nicht spekulieren**. |
| Stabile Ist-Daten für spätere Vergleiche? | **Ja** für bestehende operative und Steering-**Ist**-Pfade (Zahlungen, offene Posten, AP-Aggregate, Trend-Bewegungen) — als **Ist**-Seite, nicht automatisch als „Soll-Ist-fertig“. |
| Erster Block eher wenige Kernmetriken? | **Ja** — **empfohlen**, wenn überhaupt ein Umsetzungspfad eröffnet wird. |
| Produktbegriffe | **Budget**, **Planwert**, **Zielwert**, **Ist**, **Abweichung** — konsistent und **getrennt** von FFEC-„Expected“; **„Expected“** nicht als Synonym für **Planbudget** verwenden. |

---

## 8. Nicht-Ziele (hart)

1. **Kein** stiller Einstieg in ein großes Controlling- oder Planning-Produkt.  
2. **Keine** Vermischung von Budget-vs-Ist mit **Forecast / Expected Cash Flows** (thematisch verwandt, **fachlich** getrennt).  
3. **Keine** Behauptung vorhandener **monetärer** Planwerte im Finance-Kern, wenn das Repo sie **nicht** belastbar hergibt (siehe §7).  
4. **Keine** neue Management-Hauptarchitektur.  
5. **Keine** implizite Planungserfassung ohne **explizites** eigenes Scope-JSON / Phase-1-Alignment-Freigabe.

**Explizit:** Aus diesem Alignment folgt **nicht automatisch** eine Planning-/Controlling-Plattform — höchstens ein **eigenes**, enges **Phase-1-Implementierungs-JSON**, **nach** Daten-Belegung.

---

## 9. Stoppunkte

- Sobald ein Implementierungs-JSON **vollständige** Planungsplattform, **freie** Szenario-Engine oder **globale** BI als Phase-1-Kern vorsieht → **zurück** ins Alignment; das liegt **außerhalb** FBAS0.  
- Wenn die Datengrundlage für **Soll** fehlt → **transparent** Voraussetzungen schaffen (z. B. Option B oder **minimales** Planwert-Modell) **vor** einem großflächigen Budget-vs-Ist-UI — **nicht** die Lücke mit UI füllen.

---

## 10. Verifikation (Doku-/Alignment-Schritt)

| Prüfung | Erwartung |
|---------|------------|
| `npm run lint` | grün |
| `npm run build` | grün |

---

## 11. Nächster Schritt

Entweder:

- ein **separates, enges Phase-1-Implementierungs-JSON** für Budget-vs-Ist (nur nach **konkreter** Daten- und Achsen-Belegung), **oder**
- eine **klare Entscheidung**, dass zunächst **Voraussetzungen** für Plan-/Budgetdaten geschaffen werden müssen, **bevor** ein Vergleichskern sinnvoll ist.

**Plan-/Budget-Foundation (Soll-Quelle):** Wenn monetäre Planwerte **fachlich** als Voraussetzung gelten, ist das vorgelagerte Alignment [`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0) — **kanonische Soll-Seite** vor Budget-vs-Ist.

---

## 12. Technische Artefakte (Alignment)

| Artefakt | Rolle |
|----------|--------|
| `src/lib/finance/finance-budget-vs-actual-plan-scenarios-phase0-scope-contract.ts` | Optionaler **typisierter** Scope-Contract (nur IDs/Konstanten/Dok-Pfad); **keine** Laufzeitlogik — **optional** FBAS0-03 |

---

## 13. Quellen (Repo & Doku)

- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md)  
- [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)  
- [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)  
- [`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0 — monetäre Plan-/Budget-Foundation vor Vergleichslogik)  
- [`FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md`](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) (FPSL0)  
- [`FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md`](./FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md) (FPIBAT0)  
- `src/lib/finance/finance-expected-forecast-foundation.ts`  
- `src/lib/finance/finance-forecast-expected-cashflows-phase0-scope-contract.ts`  
- `src/lib/finance/finance-steering-management-layer-phase0-scope-contract.ts`  
- `src/lib/finance/finance-management-layer-foundation.ts`  
- `src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx`  
- `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx`  
- `supabase/migrations/20260207220000_timetracking_projects_pension.sql` (`budget_hours`)  
- `supabase/migrations/20260315120000_operation_scenarios.sql`  
