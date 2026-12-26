# Finance — Steering / Management Layer — Phase-0-Alignment

**Version:** 1.0.0  
**JSON:** `finance_steering_management_layer_phase0_alignment.json`  
**Modus:** `alignment_only` — **kein** Implementierungs-JSON, **keine** Migration, **kein** UI-Bau in diesem Schritt.

---

## 1. Meta und Ziel

| Feld | Wert |
|------|------|
| **Projekt** | Easy_ERP |
| **Domäne** | finance |
| **Priorität** | high |
| **Ziel** | Den nächsten großen Finance-Hauptblock als **zentrale Steuerungs- und Analyse-Ebene** fachlich und technisch **eng** zuschneiden, **bevor** ein Implementierungs-JSON erstellt wird. |

---

## 2. Kontext (Ist-Stand)

- Operative Finance-Kerne (Receivables/Open Items/Collections, AP/Vendor Payment Runs, Dunning-Bridge, Trend-/Outflow-Grundlagen) sind im Repo **weit ausgebaut**.
- Der **enge** Governance-/Auditability-Strang rund um Vendor Payment Runs ist **formal abgeschlossen** und soll **nicht** zu einer generischen Governance-Plattform ausgeweitet werden (`FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`, Closure).
- Als **nächster Major-Block** soll eine **übergreifende** Finance-**Steuerungs- und Analyse-Ebene** aufgebaut werden, **getrennt** von operativen Bearbeitungsflächen.

### Arbeitsregeln (verbindlich)

1. Erst Alignment, dann Implementierung.  
2. **Basic/Core** und **Plus/später** klar trennen.  
3. Keine Vermischung von **operativen Workflows** mit **Management-/Steuerungsflächen**.  
4. Keine Scope-Explosion Richtung Forecast, Budgeting, globales Reporting-System oder Compliance-Meta-Hub in **dieser** Phase.

---

## 3. Leitfrage und Entscheidungspflichten

**Primärfrage:** Wie soll der **erste** große Finance-**Steering-/Management-Layer** geschnitten werden, damit daraus anschließend ein **präzises Phase-1-Implementierungs-JSON** abgeleitet werden kann?

**Zu klären (Alignment-Ergebnis — siehe unten):**

1. Welche **Kernfunktion** die erste Steering-Seite erfüllt.  
2. Welche **KPI-Familien** in Basic/Core enthalten sind.  
3. Welche **globalen Filter** in Phase 1 zulässig und verpflichtend sind.  
4. Welche **Datenquellen** als Source of Truth dienen.  
5. Welche Module **echte Kernmodule** sind und welche **bewusst erst Plus/später**.  
6. Wie die **harte Abgrenzung** zu operativen Seiten, Governance, Forecast und Reporting/Exports aussieht.

---

## 4. Bewertete Scope-Optionen

| ID | Name | Kurzbeschreibung |
|----|------|------------------|
| **A** | Finance Executive Dashboard | Zentrale Finance-Übersicht mit KPI-Leiste, großem Trend-/Vergleichspanel und wenigen verdichteten Modulen für Management-Sicht. |
| **B** | Finance Operations Summary Layer | Leichte Übersichtsseite, primär Verweise auf operative Module, nur wenige aggregierte Kennzahlen. |
| **C** | Finance Analytics + Forecast Einstieg | Steuerungsseite inkl. erwarteter Zahlungsströme, Forecast und erweiterte Analysefunktionen **schon in Phase 1**. |

**Abwägung (aus JSON):**

| Option | Vorteile | Nachteile |
|--------|----------|------------|
| **A** | Passt zum Zielbild; schnell sichtbarer Mehrwert auf Steuerungsebene; klar von operativen Flächen trennbar. | Saubere KPI-Definitionen und belastbare Quellen nötig; Scope-Gefahr Richtung Reporting/Forecast bei unscharfer Abgrenzung. |
| **B** | Schneller; weniger KPI-Risiko. | Zu schwach als echter nächster Major-Block; Gefahr reiner Link-Hub ohne substanziellen Mehrwert. |
| **C** | Hoher strategischer Nutzen langfristig. | Für Phase 1 **zu breit**; Vermischung mit Plus/Forecast; mehr Vorlogik und Datenstabilität nötig. |

---

## 5. Bevorzugte Richtung (Zielmodell Phase 1)

**Bevorzugte Option:** **A — Finance Executive Dashboard**

**Begründung (JSON):** Option A liefert den größten **sichtbaren** Mehrwert als nächster Major-Block, bleibt aber **kontrollierbar**, wenn KPI-, Filter- und Modulgrenzen sauber im Alignment festliegen. Option B wäre **zu schwach**, Option C für Phase 1 **zu breit**.

**Repo-Bezug (ohne Implementierung):** Es existieren bereits Einstiege mit Steuerungscharakter, u. a. **Central Steering** (`/dashboard/finance/central-steering`, `finance-central-steering-service.ts`, `central-steering-query.ts`) und **Trend & Vergleich** (`trend-comparison`, `finance-trend-comparison-foundation.ts`, Outflow-Dokumentation). Die **Navigation** trennt Finanzkern-Routen (`FINANCE_NAV_TREE_CORE_ORDER` in `finance-core-nav.ts`). Ein Phase-1-JSON entscheidet **konkret**, wie Option A diese Bausteine **bündelt oder verlinkt** — **innerhalb** des untenstehenden Vertrags.

**Abgrenzung zu `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`:** Dieses Alignment legt den **Zuschnitt** der **Steuerungs-/Management-Ebene** fest. Die **Reihenfolge**, welcher strategische Block (z. B. Trend-/Outflow-Vertiefung) **zuerst** implementiert wird, bleibt **separates** Priorisierungsthema und wird hier **nicht** ersetzt.

---

## 6. Phase-1-Scope-Vertrag (aus JSON)

### 6.1 In Scope — Basic / Core

- Eine **zentrale Finance-Steering-Seite** als neue übergeordnete Übersichts- und Analysefläche (Zielbild Option A).  
- **KPI-Leiste** mit klar definierten Kernkennzahlen aus **bereits vorhandenen** Finance-Datenquellen.  
- **Ein großes Trend-/Vergleichspanel** mit genau definierter Metriklogik und klarer Aggregation (z. B. Woche/Monat).  
- **Globale Basisfilter** für Zeitraum und nur die **minimal nötigen** zusätzlichen Achsen, sofern repo-nah belastbar.  
- **Wenige** klar abgegrenzte Detailmodule auf Management-Ebene, z. B. offene Rechnungen, Mahnungen/Ausstände, Einnahmen/Ausgaben.  
- **Klare Verlinkung** in bestehende operative Detailflächen, **ohne** deren Logik in die Steering-Seite zu kopieren.

### 6.2 Kandidaten — Plus oder später

- Gespeicherte Ansichten für Steering.  
- Erweiterte Projekt-/Kunden-/Gesellschaftsfilter.  
- Drilldowns über mehrere Ebenen.  
- Forecast / erwartete Zahlungsströme (als **Kern** von Phase 1 **nicht** vorgesehen — siehe 6.3).  
- Budget-vs-Ist.  
- Szenarien / Planwerte.  
- Erweiterte Reporting-/Export-Varianten.  
- Multi-Company-/Multi-Entity-Ausbau über die Phase-1-Basis hinaus.

### 6.3 Explizit Out of Scope (Phase 1)

- Umbau oder Neudefinition **operativer** Receivables-/AP-Workflows.  
- Neuer **Governance-, Compliance- oder Approval-Block**.  
- **Globale** Reporting-Plattform oder universelles BI-System.  
- **Forecast** als vollwertiger Kernbestandteil von Phase 1.  
- Budgeting- oder Controlling-System jenseits einfacher späterer Anschlussfähigkeit.  
- **Generischer Meta-Hub**, der nur bestehende Seiten sammelt, **ohne** echte Steuerungslogik.

---

## 7. Repo-Analyse — Antworten (Grundlage für Phase-1-JSON)

### 7.1 Datenpfade und Source of Truth (Kandidaten)

| Frage | Repo-nah begründete Antwort |
|--------|------------------------------|
| Welche Finance-Datenpfade sind stabil genug für eine zentrale KPI-Leiste? | **Open Items** (`open-items-service.ts`, kanonisch für Forderungs-Offenstand laut bestehender Steuerungslogik). **AP / Verbindlichkeiten** über `accounts-payable-service` / AP-Liabilities-Steering (`ap-liabilities-steering-service.ts`, `finance_accounts_payable`). **Zahlungseingänge/-zeiträume** über bestehende Steuerungs-Helfer (`getPaymentPeriodTotals`, `finance-steering.ts`). Keine **zweite** parallele Wahrheit neben diesen Services einführen. |
| Welche Kennzahlen sind ohne neue Grundarchitektur belastbar ableitbar? | Aggregationen aus **Open-Item-Zeilen** (AR-Snapshot in `finance-central-steering-service.ts` — `computeArSnapshotFromItems`). AP-Kennzahlen über **bestehende** AP-Steering-Ladung. **Cash-In** Periodensummen über `getPaymentPeriodTotals`. Trend-/Outflow: **bereits** dokumentierte Metriken (`FINANCE_TREND_COMPARISON_FOUNDATION.md`, `FINANCE_OUTFLOW_TIME_SERIES_UI.md`) — **kein** Vermischen inkompatibler Zeitanker im selben Chart ohne separates JSON. |
| Welche Aggregationslogik existiert oder ist repo-nah ergänzbar? | Central Steering komponiert **bestehende** Domain-Services (`finance-central-steering-service.ts` — explizit keine Netto-Kennzahlen über Domänen). Trend-Foundation definiert Granularität und erlaubte Serien. |
| Welche Screens für Drilldown-/Weiterleitung? | `open-items`, `payments`, `finance-core-accounts-payable`, `ap-liabilities-steering`, `finance-core-vendor-payment-runs`, `trend-comparison`, `management-layer-phase-2` (Navigations-Hub, keine neue KPI-Wahrheit laut `FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md`). |
| Welche Filterdimensionen Phase-1-tauglich? | Bereits in **Central Steering / AP-Steering** angelegt: Stichtag **`asOf`**, Bewegungsfenster **`procFrom` / `procTo`**, optional **`customer`**, **`vendorId`**, **`legalEntityId`**, **`apStatus`** (`central-steering-query.ts` / `ap-liabilities-steering-query.ts`). **Kein** Auffüllen mit Multi-Achsen-Filtern ohne belastbare Query — Kandidaten für **Plus/später** (siehe 6.2). |

### 7.2 UI / IA

| Frage | Antwort |
|--------|---------|
| Trennung Steuerung vs. operativ? | Sidebar-Ordnung `FINANCE_NAV_TREE_CORE_ORDER` (`finance-core-nav.ts`) trennt Finanzkern (Steuerung/Trend/…) von Vertriebslisten. Management Layer Phase 2 ist **Navigations-Hub**, keine aggregierte Management-Gesamtwahrheit (`FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md`). |
| Echte Überblicksmodule vs. Mini-Kopien? | Steering-Seiten sollen **verdichtete** Kennzahlen und **Links** liefern; **keine** vollständige Kopie operativer Tabellen als „Management-Wahrheit“. |
| KPI-/Modul-Anzahl Phase 1? | Wenige KPIs und wenige Module — **nicht** überladen; Detailtiefe bleibt auf **operativen** Routen. |

---

## 8. KPI-Familien (Basic/Core — Kandidatenliste)

Aus **JSON-Pflicht** und **Repo-Beleg** (keine neue Architektur):

| Familie | Inhalt (Kernidee) | Repo-Anker |
|---------|-------------------|-------------|
| **Forderungen / Offene Posten** | Offenstand, Fälligkeit, Überfälligkeit (aggregiert) | Open Items + `computeArSnapshotFromItems` |
| **Verbindlichkeiten / AP** | Bestand/Aging nach bestehender AP-Steering-Logik | `loadApLiabilitiesSteeringData`, `ap-kpi-service` (Drilldown-URLs) |
| **Einzahlungen / Cash-In (Zeitraum)** | Summen im gewählten Fenster | `getPaymentPeriodTotals` |
| **Auszahlungen / Bewegung** | Outflow-Zeitreihe **nach** bestehender Trend-/Outflow-Policy | `cash_out_executed` etc. laut `FINANCE_OUTFLOW_TIME_SERIES_UI.md` — **nicht** mit Forecast vermischen |

**Ausgeschlossen** als Phase-1-Kern (siehe 6.3 und `MANAGEMENT_LAYER_PROHIBITED_CONCEPT_IDS` in `finance-management-layer-foundation.ts`): u. a. Cross-Domain-Netto, Headline-Forecast-KPI, Budget-vs-Ist-Headline, Working-Capital/Coverage als Management-Kopfzeile.

---

## 9. Globale Filter Phase 1 (Minimalumfang)

**Verpflichtend / Basis:** Zeitraum über **`asOf`** (Stichtag AP/AR-Logik) und **`procFrom` / `procTo`** (Bewegungs-/Prozessfenster), konsistent mit `CentralSteeringQuery`.

**Optional, nur wenn repo-nah belastbar und produktisch gewollt:** `customer` (AR/Cash-In), `vendorId`, `legalEntityId`, `apStatus` — wie in `parseCentralSteeringQuery` / AP-Steering-Query.

**Nicht** als globale Phase-1-Pflicht: erweiterte Multi-Entity-/Projektfilter (→ 6.2).

---

## 10. Basic vs. Plus — Matrix (Überblick)

| Thema | Basic / Core (Phase 1 Zielbild A) | Plus / später |
|-------|-----------------------------------|---------------|
| Zentrale Steering-Fläche mit KPI-Leiste | ✓ | Erweiterung nur mit JSON |
| Großes Trend-/Vergleichspanel (eine definierte Metriklogik) | ✓ | Zusätzliche Serien nur nach Doku/JSON |
| Minimale globale Filter | ✓ | Gespeicherte Ansichten, mehr Dimensionen |
| Verlinkung operative Details | ✓ | Mehrstufige Drilldowns |
| Forecast / Expected als Kern | ✗ | Eigener Scope |
| Budget-vs-Ist, Szenarien | ✗ | Eigener Scope |
| Globales BI / Export-Reporting-System | ✗ | Eigener Scope |

---

## 11. Abgrenzungen (hart)

| Nachbar | Abgrenzung |
|---------|------------|
| **Operative Module** | Keine Ersetzung von Open Items, AP-Worklist, Payments, Vendor Runs; Steering **leitet weiter**, kopiert keine Geschäftslogik. |
| **Governance / Compliance** | Vendor-Payment-Governance-Strang **geschlossen**; kein neuer globaler Approval-Block aus diesem Alignment. |
| **Forecast / Expected** | `expected-cash-flows` bleibt **eigenständig** (Foundation-Support in Nav); **kein** Forecast-Kern in Phase-1-Steering ohne separates JSON. |
| **Reporting / Exporte** | Grenzen wie `FINANCE_CSV_EXPORT_BOUNDARIES.md`; kein universelles Reporting als Phase-1-Ziel. |
| **Management Layer Phase 2** | Bleibt **Navigations-/IA-Hub**, keine zweite Management-KPI-Wahrheit (`FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md`). |

---

## 12. Deliverables und Nicht-Ziele

### Erfüllt durch dieses Alignment

- [x] Klares **bevorzugtes Modell** für den ersten Steering-/Management-Block (**Option A**).  
- [x] Phase-1-Scope **enger** als generisches Finance-Analytics- oder Forecast-Programm.  
- [x] **Basic** vs. **Plus** explizit getrennt.  
- [x] Datenquellen- und KPI-Familien **repo-nah** begründet.  
- [x] **No-Gos** und **Later** dokumentiert.  
- [x] Grundlage für ein **anschließendes Phase-1-Implementierungs-JSON**.

### Nicht-Ziele (dieser Schritt)

- Kein Implementierungs-JSON.  
- Keine Migration.  
- Kein UI-Bau.  
- Keine neue globale Finance-Architektur.  
- Kein künstliches Auffüllen des Scopes mit Plus-Themen.

### Optionales Code-Artefakt

Kleiner **typisierter** Scope-Contract: `src/lib/finance/finance-steering-management-layer-phase0-scope-contract.ts` (nur Typen/Konstanten, **keine** Laufzeitlogik) — siehe Datei.

---

## 13. Verifikation

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |
| Tests | Nur falls Contracts testbar; sonst nicht erforderlich |

---

## 14. Nächster Schritt

Umsetzung Phase 1 (FSML1) am Repo: `FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md` — kanonische Executive-Fläche `central-steering`, KPI-Leiste, eingebettetes Trend-/Outflow-Panel, Filter inkl. `grain`.

Das ursprüngliche Implementierungs-JSON (`finance_steering_management_layer_phase1_implementation.json`) war die Auftragsbasis; die Doku oben beschreibt den **Ist-Stand** nach Merge.

**Phase 2 (FSML2) — formaler Kernblock-Abschluss:** Polish, leichte Deep-Link-Kohärenz und Boundary-Lock in [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md). Forecast, Budget-vs-Ist, Szenarien und erweiterte BI/Analytics sind **nicht** Teil dieses abgeschlossenen Kernblocks.
