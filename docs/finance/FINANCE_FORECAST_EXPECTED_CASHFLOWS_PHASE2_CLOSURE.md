# Finance — Forecast / Expected Cash Flows — Phase-2-Abschluss (FFEC2)

**Version:** 1.0  
**JSON:** `finance_forecast_expected_cashflows_phase2_polish_boundary_lock_closure` v1.0  
**Modus:** `implementation` — Microcopy, sichtbare Grenzen, Deep-Link-/Basisrouten-Klarstellung, formale Closure-Doku; **keine** neue Forecast-Engine, **keine** Budget-/Szenario-Logik, **keine** Migration.

---

## 1. Phasenfolge

| Phase | Dokument | Inhalt |
|-------|----------|--------|
| **FFEC0** | [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md) | Scope, Datenquellen-Lesart, Non-Goals vor Implementierung |
| **FFEC1** | [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md) | Read-only-Kern auf `/dashboard/finance/expected-cash-flows`, Loader/Query, Foundation-Badges, Deep-Links |
| **FFEC2** | dieses Dokument | Polish, Boundary-Lock, sprachlicher Abschluss desselben Kerns |

---

## 2. Finaler Kern-Scope (nach FFEC2)

- **Eine** read-only Fläche: erwartungsnahe Zahlungsströme aus **offenen** Forderungen/Verbindlichkeiten (Fälligkeits-/Offen-Scheiben zum Stichtag), **eingeschränkt** geplanter Vendor-Lauf-Outflow im Prozessfenster (Anker `created_at`), **Referenz-/Ist-Bewegungen** (Cash-In verbucht, ausgeführte Vendor-Runs) nur zur Einordnung.
- **Keine** exakte Zukunftsvorhersage; **keine** Budget-/Planansicht; **keine** Forecast-Engine-UI.

---

## 3. Datenquellen-Lesart (unverändert zu FFEC1)

- Wie in FFEC1: `finance-expected-cash-flows-loader.ts` komponiert Open Items, AP-Liabilities-Steering, Zahlungsperioden-Totals usw.; Foundation-Kontrakte und Semantik in `finance-expected-forecast-foundation.ts`.
- **Expected** = repo-nahe Erwartungsnuancen aus Beständen/Scheiben und begrenztem Prozessfenster.  
- **Observed** = verbuchte/ ausgeführte Bewegungen im Fenster (andere Zeitanker als Fälligkeit).  
- **Reference** = Trend-/Vergleichs-Kontext — macht die Seite nicht zum Forecast.

---

## 4. Sichtbare Grenzen (FFEC2-Verstärkung)

In der UI sind u. a. verankert:

- Kein Forecast-/Szenario-Engine; keine kanonische Cash-Forecast-KPI im Finanzkern.
- Fälligkeits-/Offen-Scheiben sind Bestände, keine zugesagten Banktermine; Multi-Currency nicht still summieren; Teilzahlungen können Scheiben unscharf machen.
- Vendor-Zahlungsläufe: Link zur **Basisroute** ohne Prozessfenster-Vorbelegung, weil die Zielseite keinen kompatiblen kanonischen Kontext fortsetzt — erklärt in Kurztext neben dem Link.
- Foundation-Tier-Badges: **nutzerlesbare** Beschriftungen (keine rohen internen IDs in der sichtbaren Microcopy).

---

## 5. Deep-Link-Prinzip

- Drilldowns tragen Stichtag und Kontext **nur**, wo die Zielroute dieselben GET-Parameter versteht (Open Items, AP-Listen, KPI-Drilldowns, Zahlungsliste mit Datumsfenster, verlinkte Phase-2-Routen mit `serializeCentralSteeringQuery`).
- **Generische Basisrouten** (z. B. Vendor-Payment-Runs-Liste) bleiben absichtlich ohne Fenster-Query — dokumentiert und in der UI kurz begründet, **ohne** neue Query-Parameter zu erfinden.

---

## 6. Non-Goals (expliziter Boundary-Lock)

**Nicht** Teil des mit FFEC2 formal abgeschlossenen Forecast-/Expected-Cash-Flows-Kernblocks:

- Budget-vs-Ist, Planwerte, Jahresplanung als Kern  
- Szenarien, Wahrscheinlichkeitsmodelle, manuelle Forecast-Overrides  
- Treasury-/Liquiditätsplanung als Plattform  
- Globale BI-/Analytics-Gesamtwahrheit  
- Implizite Wiedereröffnung des geschlossenen Steering-/Management-Layers (FSML)  
- Governance-/Auditability-Erweiterung **in** diesem Strang  

Der **nächste** große Produkt-Schritt ist ein **eigenes** Alignment (z. B. Budget-vs-Ist / Szenarien) oder ein anderer klar abgegrenzter Major-Block — **nicht** eine stillschweigende „FFEC3“-Fortsetzung desselben Kerns.

---

## 7. Verifikation (FFEC2)

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |
| Zusätzliche Tests | Nur bei geänderter Helper-/Loader-Logik sinnvoll; bei Microcopy/i18n/Doku allein **kein** zusätzlicher Test zwingend (Transparenz in diesem Dokument). |

---

## 8. Querverweise

- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md)  
- [`FINANCE_EXPECTED_CASH_FLOWS_UI.md`](./FINANCE_EXPECTED_CASH_FLOWS_UI.md)  
- [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)  
- [`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md)  
- [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)  
- [`FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md`](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) (FBAS0 — separates Alignment für Budget-vs-Ist / Planwerte / Szenarien; **kein** impliziter FFEC-Folgeschritt)
- [`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0 — monetäre Plan-/Budget-Foundation / Soll-Quelle; **kein** FFEC-Kern)
