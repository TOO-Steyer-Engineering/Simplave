# Finance — Plan / Budget Foundation — Phase-0-Alignment (FPBF0)

**Version:** 1.0  
**JSON:** `finance_plan_budget_foundation_phase0_alignment` v1.0  
**Modus:** `alignment_only` — **kein** UI-Bau, **keine** neue Route, **keine** Migration, **kein** Implementierungs-JSON in diesem Schritt.

**Bezug:** [`FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md`](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) (FBAS0), [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md), [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md), [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md), [`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md), [`FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md`](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) (FPSL0 — vorgelagerte Ist-/Eingangs-/Projekt-Quelllogik vor FPBF1), [`FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md`](./FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md) (FPIBAT0 — Finance/Projects-Boundary und Projekt-Freigabe-Zielbild vor Planzeile)

---

## 1. Meta und Ziel

| Feld | Wert |
|------|------|
| **Projekt** | Easy_ERP |
| **Domäne** | finance (mit Querschnitt zu Projekten / HR-Rechtsträgern) |
| **Subdomäne** | plan_budget_foundation |
| **Phase** | FPBF0 |
| **Ziel** | Festlegen, wie eine **erste durchgängige monetäre Soll-/Plan-/Budget-Quelle** strukturiert sein soll, damit spätere Budget-vs-Ist- und Planvergleichsblöcke **auf einer belastbaren Grundlage** aufsetzen können — **ohne** Budget-vs-Ist oder Controlling-Plattform in diesem Schritt zu implementieren. |

**Bevorzugte inhaltliche Richtung (JSON):** Zuerst eine **enge, monetäre** Plan-/Budget-Foundation als **kanonische Soll-Quelle**, **bevor** Budget-vs-Ist, Planvergleiche oder Szenarien umgesetzt werden.

---

## 2. Kontext und Problemstellung

### 2.1 Kurzfassung

- FBAS0 hat festgehalten, dass im Repo **keine** durchgängige monetäre Soll-/Plan-/Budget-Quelle im Kern-Finance-Bereich als kanonische Vergleichsbasis existiert.
- Für einen belastbaren Budget-vs-Ist-Block muss diese **Soll-Seite zuerst** als **eigenes** Fundament beschrieben (und später implementiert) werden.
- **Nutzer-Vorgaben (fix):** Planwerte **monetär**, **fachlich gepflegt**, **pro Zeitraum**, **pro Firma/Gesellschaft**, **pro Projekt**.

### 2.2 Warum jetzt

- Ohne Plan-/Budget-Foundation würde Budget-vs-Ist **spekulative** Planwerte voraussetzen.
- Ist-, Steering- und Forecast-/Expected-Blöcke sind weit genug; die **Soll-Seite** ist der nächste sinnvolle Ausbauschritt — **kontrolliert** definiert, damit sie später **einzige** kanonische Soll-Quelle werden kann.

---

## 3. Nutzer-Vorgaben (fix) und Implikationen

| Vorgabe | Implikation |
|---------|-------------|
| Monetär | Beträge in **Währung** (Minor Units / ISO-Codes) — keine reinen Stunden- oder Mengenplanwerte als Ersatz für monetäre Budgets in dieser Foundation. |
| Fachlich gepflegt | **Read/Write**-fähige Datengrundlage (nicht nur Ableitung aus Ist) — konkrete **Pflege-UI** gehört in **Phase 1 Implementierung**, nicht in FPBF0. |
| Pro Zeitraum | Periodische Planzeilen — siehe §6 zu Granularität. |
| Pro Firma/Gesellschaft | Verknüpfung zu der im Repo etablierten **Rechtsträger-/Gesellschafts-Struktur** — siehe §7. |
| Pro Projekt | Verknüpfung zur **Projekt**-Entität — siehe §7; **offen** bleibt, ob ausschließlich projektgebundene Zeilen oder auch tenant-weite Zeilen (nullable Projekt) in Phase 1 erlaubt sind (§8). |

---

## 4. Alignment-Fragen (Beantwortung auf FPBF0-Ebene)

| Frage | Entscheidung / Leitplanken (FPBF0) |
|-------|-------------------------------------|
| Wie soll die erste monetäre Foundation fachlich geschnitten sein? | **Option A** (siehe §5): schmale Foundation — **Zeitraum + Gesellschaft (Legal Entity) + Projekt** als Kernachsen, **ein** monetärer Planbetrag pro Planzeile (ohne Kategorie-Split in Phase 1). |
| Zeitraum, Gesellschaft, Projekt — verpflichtend vs. optional? | **Fachlich fix:** alle drei Dimensionen sind **vorgesehen**. Technische **Optionalität** von `project_id` (z. B. für nicht-projektgebundene Planung) ist **nicht** in FPBF0 endgültig — **offenes** Thema für Phase-1-JSON (§8). |
| Welche Werte in Phase 1 der Foundation? | **Ein** monetärer **Plan-/Budgetbetrag** pro Planzeile (Semantik: „geplanter Cash-relevanter oder P&L-relevanter Betrag“ im **Phase-1-JSON** zu präzisieren — nicht in FPBF0 spekulieren). **Kein** erzwungener Split in Erlös/Kosten in der **ersten** Foundation-Zeile, sofern nicht explizit nachgerüstet (Plus/später). |
| Wie viel Eingabe-/Pflege-Logik in der ersten Foundation? | **Foundation = Datenmodell + klare Grenzen**; **Pflegefläche** ist Implementierungsphase — Umfang **minimal** halten, um keine Planning-Plattform zu werden. |
| Referenz „Firma/Gesellschaft“ im Repo? | **Rechtsträger:** `public.hr_core_legal_entities` — in Finance bereits kanonisch für u. a. `finance_accounts_payable.legal_entity_id` und zentrale Steuerungs-Filter (`legalEntityId` in Queries). **Nicht** synonym mit Tenant-„Company“-Oberfläche allein. |
| Kanonische Produktbegriffe? | **Planwert** / **Budget** als Oberbegriff; **Soll** eher für **Vergleich** (Budget-vs-Ist), nicht als Spaltenname allein; **Zielwert** optional synonym — **ein** Glossar im Phase-1-JSON festlegen. |
| Versionierung, Freigabe, Historie? | **Phase 1 Foundation:** bewusst **einfach** — `created_at` / `updated_at` als Minimum; **keine** Versionierungs-/Freigabe-Maschine in der ersten Foundation (Plus/später). |

---

## 5. Optionen A / B / C

### 5.1 Option A — Schmale Budget-Foundation mit periodischen Planwerten je Gesellschaft und Projekt

**Beschreibung:** Monetäre Soll-Quelle mit gepflegten Planwerten pro **Zeitraum**, pro **Legal Entity** und pro **Projekt**, **ohne** Szenarien, **ohne** komplexe Versionierung, **ohne** Freigabelogik.

| Stärken | Risiken |
|---------|---------|
| Entspricht den fixierten Nutzeranforderungen | Enger Zuschnitt — spätere Erweiterungen brauchen eigenes JSON |
| Klar als kanonische Soll-Quelle definierbar | |
| Geringstes Scope-Risiko für einen **Foundation**-Schritt | |

### 5.2 Option B — Zusätzliche Kategorien/Kostenarten schon in Phase 1

**Beschreibung:** Weitere Dimensionen (Budgetart, Kostenart, Erlösart …) bereits in der ersten Foundation.

| Stärken | Risiken |
|---------|---------|
| Langfristig flexibler | Höheres Modellierungs- und UI-Risiko |
| | Für **erste** Foundation wahrscheinlich **zu breit** |

### 5.3 Option C — Planning-Basis mit Versionen, Szenarien, Freigabe

**Beschreibung:** Umfassende Planungsbasis ab Tag eins.

| Stärken | Risiken |
|---------|---------|
| Langfristig mächtig | **Klar zu groß** für den nächsten sinnvollen Schritt |
| | Kipp schnell in Planning-/Controlling-Produkt |

---

## 6. Bevorzugte Richtung

| Feld | Wert |
|------|------|
| **Bevorzugte Option** | **A** |
| **Begründung** | Erfüllt die fixierten Anforderungen mit **geringstem** Scope-Risiko; schafft **kanonische Soll-Quelle** ohne Kategorie-/Szenario-/Freigabe-Komplexität. B kann folgen, wenn Dimensionen fachlich nötig sind. C ist für diesen Schritt ungeeignet. |

---

## 7. Repo-nahe Referenz- und Modellprüfung (FPBF0-02)

### 7.1 Geprüft / maßgeblich

| Thema | Repo-Befund |
|-------|----------------|
| **„Gesellschaft“ / Rechtsträger** | Tabelle `public.hr_core_legal_entities` — **UUID**-Primärschlüssel, tenant-bezogen; Finance nutzt `legal_entity_id` u. a. in `finance_accounts_payable` (Migration `20260326121500_finance_accounts_payable_foundation.sql`). Zentrale Steuerung & Drilldowns: Query-Parameter `legalEntityId` (`central-steering-query.ts`, `ap-liabilities-steering-query.ts`). **Empfehlung FPBF0:** Plan-/Budgetzeilen referenzieren **`hr_core_legal_entities.id`** als kanonische **Gesellschafts-/Rechtsträger-**Referenz — **nicht** allein „Company“-UI ohne ID-FK. |
| **Projekt** | `public.projects` — u. a. `tenant_id`, `code`, `name`, `budget_hours` (Migration `20260207220000_timetracking_projects_pension.sql`). **Hinweis:** `budget_hours` ist **Stunden**, nicht monetär — monetäre Planwerte der neuen Foundation sind **eigenständig**. |
| **Zeitraum / Periodik** | Finance-Steuerung arbeitet mit **ISO-Datum** (`asOf`, `procFrom`/`procTo`); Default-Bewegungsfenster zu `asOf` ist **Kalendermonat** (`defaultProcessWindowForAsOf` in `ap-liabilities-steering-query.ts`). Trend-Panel: Granularität **Woche/Monat** (`grain` in `central-steering-query.ts`). **Empfehlung FPBF0:** erste Foundation nutzt **Kalendermonat** als **Mindestgranularität** für Planzeilen (Start/Ende oder `year-month` als Schlüssel) — **abzustimmen** im Phase-1-JSON (Geschäftsjahr vs. Kalenderjahr **offen**, wenn nicht im Repo vorgegeben). |
| **Andockpunkte** | Keine bestehende Tabelle „finance_budget_lines“ o. ä. im geprüften Kern — **neues** Fundament; Anbindung an Tenant, Legal Entity, Projekt über bestehende IDs. |

### 7.2 Explizit beantwortet (aus Repo)

| Frage | Antwort |
|-------|---------|
| Referenz für „Firma/Gesellschaft“? | **`hr_core_legal_entities`** (UUID), konsistent mit Finance-AP und Steering-Filtern. |
| Ist „Projekt“ immer Pflicht? | **Fachlich** vom Nutzer pro Projekt gefordert — **technisch** kann Phase 1 `project_id` **NOT NULL** wählen oder nullable + Regeln; **Entscheidung** im Phase-1-JSON, nicht spekulativ hier. |
| Periodisierung repo-nah? | **Monat** als anschlussfähig an bestehende Datums-/Fensterlogik; Quartal/Jahr als Aggregation **Plus/später** oder zweite Phase. |
| Bezeichner im Code (amount)? | Kanonisch erst im Implementierungs-JSON festlegen; Kandidaten: `plan_amount_minor` + `currency_code` (analog andere Finance-Beträge). |

### 7.3 Offen (nicht spekulativ entscheiden)

- Geschäftsjahr vs. Kalendermonat für „Periodenstart“.
- Ob **eine** Planzeile pro (Monat, Legal Entity, Projekt) ausreicht oder ein **Werttyp** (z. B. Erlös vs. Kosten) schon früh nötig wird — **Option A** neigt zu **einer** Kennzahl pro Zeile; bei fachlichem Zwang **FBAS0/FPBF0** durch Phase-1-JSON anpassen.
- Tenant-weite Planung **ohne** Projekt: nur falls fachlich doch nötig — **nullable** `project_id` oder Dummy-Projekt; **explizit** im Phase-1-JSON.

---

## 8. Datenmodell-Themen (Entscheidungsliste für Phase 1)

| Thema | FPBF0-Leitplanken |
|-------|-------------------|
| Eindeutigkeit Planzeile | **Ziel:** eindeutig pro **Zeitraum + legal_entity_id + project_id** (ggf. + `tenant_id`); **Werttyp** nur wenn fachlich nötig — sonst **eine** monetäre Spalte. |
| Zeitraum | Modellierung als **Monatszeitraum** (z. B. `period_start` date, erste Tag des Monats) oder `year`+`month` — **Implementierungsdetail** Phase 1. |
| Einnahmen vs. Ausgaben | Nicht zwingend in **erster** Zeile splitten; **Plus/später** oder zweite Iteration. |
| Nicht projektgebunden | Nur wenn explizit beschlossen; sonst **Projekt Pflicht** in DB. |
| Status draft/active | **Optional** Phase 1; Minimum: aktive Planzeilen ohne Workflows. |
| Audit | `created_at` / `updated_at` / `created_by` **optional** Phase 1; volle Historie **Plus/später**. |

---

## 9. Phase-1-Scope-Vertrag (Vorläufig — Implementierung folgt per eigenem JSON)

### 9.1 Basic / Core

- Kanonische **monetäre** Soll-/Plan-/Budget-Quelle (neues Datenmodell — **nach** FPBF0 per Migration/Implementierung).
- Pflege **pro Zeitraum**, **pro Gesellschaft (Legal Entity)**, **pro Projekt** — gemäß Nutzer-Vorgaben.
- **Minimalmodell** ohne Szenarien, ohne komplexe Versionierung.
- **Read-/Write**-fähig für spätere Vergleiche — **Trennung:** diese Foundation **ist nicht** Budget-vs-Ist-UI und **nicht** Forecast.
- Klare **Trennung** zwischen Foundation und späterem Budget-vs-Ist-Frontend (FBAS-Folge).

### 9.2 Plus / später

- Kategorien, Kostenarten, mehrdimensionale Budgets, Versionierung, Freigabe, Szenarien, What-if, Mehrjahresplanung, Massenimport — nur mit **eigenem** Scope-JSON.

### 9.3 Out of scope (diese Foundation / FPBF0)

- Vollständige Planning-Plattform.
- **Budget-vs-Ist-Vergleich** als Produktfläche (gehört zu **FBAS**-Folge, nicht zur reinen Foundation).
- Forecast-/Treasury-/BI-Vermischung.
- Governance-/Approval-Ausbau in diesem Strang.
- Freie Szenario-Engine.
- **Implizite** Wiedereröffnung von FSML oder FFEC.

---

## 10. Nicht-Ziele (hart)

1. Keine sofortige Controlling-Komplettlösung.  
2. Keine freie Szenario- oder Versionierungsmaschine in Phase 1 der Foundation.  
3. Kein verstecktes Budget-vs-Ist **innerhalb** des Foundation-Blocks.  
4. Keine überladene multidimensionale Planung im ersten Schritt.  
5. Keine künstliche Vermischung mit Forecast, Governance oder Executive Dashboard.

**Explizit:** FPBF0 **bereitet** die Soll-Quelle vor; **Budget-vs-Ist** bleibt **Out-of-Scope** bis zur FBAS-/Implementierungs-Linie.

---

## 11. Stoppunkte

- Sobald Phase-1-JSON **Vergleichs-UI**, **Szenarien** oder **globale** BI als Teil „Foundation“ vorsieht → **zurück** ins Alignment.  
- Migration nur mit **eigenem** Implementierungs-JSON nach FPBF0 — **nicht** in der Alignment-Session.

---

## 12. Verifikation (Doku-/Alignment-Schritt)

| Prüfung | Erwartung |
|---------|------------|
| `npm run lint` | grün |
| `npm run build` | grün |

---

## 13. Nächster Schritt

Separates, **enges Phase-1-Implementierungs-JSON** für die **monetäre Plan-/Budget-Foundation** (Datenmodell, Pflege-Minimal-UI, Rechte, Tenant-Scope) — **nicht** in derselben Session wie FPBF0.

---

## 14. Technische Artefakte (Alignment)

| Artefakt | Rolle |
|----------|--------|
| `src/lib/finance/finance-plan-budget-foundation-phase0-scope-contract.ts` | Optionaler typisierter Scope-Contract (IDs, Konstanten, Doc-Pfad) — FPBF0-03 |
| [`FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md`](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) | FPSL0 — welche Quelllogiken vor FPBF1 fehlen oder nur teilweise existieren |
| `src/lib/finance/finance-projects-source-logic-foundations-audit-scope.ts` | FPSL0 — optionale Bereichs-/Status-Konstanten |
| [`FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md`](./FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md) | FPIBAT0 — Zielverteilung Finance vs. Projects; Projektbezug/Freigabe vor FPBF1 |
| `src/lib/finance/finance-projects-invoice-boundary-approval-tracking-phase0-scope-contract.ts` | FPIBAT0 — optionale Alignment-IDs |

---

## 15. Quellen (Repo & Doku)

- [`FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md`](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md)  
- [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)  
- `src/lib/finance/ap-liabilities-steering-query.ts` (`defaultProcessWindowForAsOf`)  
- `src/lib/finance/central-steering-query.ts`  
- `supabase/migrations/20260207220000_timetracking_projects_pension.sql` (`public.projects`)  
- `supabase/migrations/20260326121500_finance_accounts_payable_foundation.sql` (`legal_entity_id` → `hr_core_legal_entities`)  
