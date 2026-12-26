# FPRI9 — Finance: Kurz-Repriorisierung nach FMP2P1

**Audit-ID:** FPRI9  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung in diesem Block).  
**Bezug:** FRAA2, FPRI8, **FMP2P1**, FARW4, FMP2B, FPBW3, FARW3, FMAT1, FCMB1, FPAV1/FPCF1/FPAU1, PCFS1, FROAD1.  
**Repo-Stichprobe (Apr. 2026):** `src/app/(main)/dashboard/finance/**` (Phase-2, Snapshot-Bundle, Central Steering), `src/lib/finance/finance-snapshot-bundle-query.ts`, `docs/finance/FMP2P1_*`, `FinanceSectionTree.tsx`.

---

## 1. Aktueller Stand nach FMP2P1 (Repo-Realität)

| Befund | Kurz |
|--------|------|
| **FMP2P1 umgesetzt** | `snapshotBundleQueryStringFromCentralSteeringQuery` existiert; **Trend & Comparison**, **Expected Cash Flows**, **RvL Phase 2**, **Cash-In vs Cash-Out Phase 2** und **Management Layer Phase 2** bauen den Snapshot-Bundle-Link mit konsistenter Query (inkl. Trend-Grain) wie in `FMP2P1_FINANCE_MANAGEMENT_PHASE2_POLISH.md` beschrieben. |
| **Snapshot-Bundle-Seite** | `snapshot-bundle/page.tsx` unverändert zentral; Parse/Serialize über `finance-snapshot-bundle-query`. |
| **Central Steering** | **Kein** Header-Link `Routes.finance.snapshotBundle` in `central-steering/page.tsx` (weiterhin **VTG-08** und Karten mit `variant="snapshot"`). Entspricht der **FMP2P1**-Abgrenzung („Central Steering außerhalb“). |
| **FRAA2-Dauerbaustellen** | Unverändert **deferred:** Treasury, Collections-Engine, Dunning-Mapping-Vereinheitlichung, kanonische Outflow-Vollständigkeit außerhalb der Run-Welt, „eine Management-Netto-Zahl“ — **keine** Schließung durch FMP2P1 (bewusst). |

**Hebelverschiebung:** FPRI8 hatte **FMP2P1** als **Top-1** nach FARW4 empfohlen — **geliefert**. Die dokumentierte **Phase-2 ↔ Snapshot-Bundle-Navigationslücke** ist **geschlossen**.

---

## 2. Vergleich: plausible nächste Richtungen (JSON-Pflicht)

### Richtung A — **Kein weiterer verpflichtender Finance-Build in diesem Zyklus** („effektiv abgeschlossen“)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel im Kontrollsinne** — vermeidet **Momentum-Implementierung** ohne neues Zielbild; der sichtbarste **Kohärenz-Rest** aus FPRI8 ist erledigt. |
| **architectural_readiness** | **N/A / maximal** — kein neuer Code-Pfad. |
| **semantic_risk** | **Minimal** — keine neuen monetären oder Anker-Mix-Wahrheiten. |
| **dependency_on_new_foundations** | **Keine**. |
| **user_visible_value** | **Kein** zusätzlicher Feature-Sprung; **Stabilität** und klare Zyklusgrenze. |
| **fit_with_current_roadmap_state** | **Hoch** nach FROAD1 + FARW4 + FMP2P1 — Kernpakete sind gesetzt, FRAA2-Gaps sind **benannt deferiert**. |

### Richtung B — **Reines Cleanup / Polish** (ohne Produkt-JSON)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Niedrig** — z. B. optionaler **Header-Link Snapshot Bundle** auf **Central Steering** zur Parität mit Phase-2-Seiten; Nutzer haben **bereits** VTG + Management/Trend/etc. |
| **architectural_readiness** | **Sehr hoch** — kleine UI-Ergänzung, gleicher Query-Helper wie FMP2P1. |
| **semantic_risk** | **Sehr niedrig**. |
| **user_visible_value** | **Gering**, rein navigational. |

### Richtung C — **Begrenzter Produkt-Block** (nicht-Cleanup)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel bis hoch**, **nur** wenn ein **neues** JSON ein konkretes Problem benennt (z. B. weiteres AR-Wave, BvA-Projekt-/Ist-Tiefe, Trend-Datenexpansion **mit** kanonischer Disziplin). |
| **architectural_readiness** | **Mittel** — abhängig vom Thema; BvA/Trend ohne strikte Anker-Trennung **riskant**. |
| **semantic_risk** | **Mittel bis hoch** bei Ist-Familien, Forecast-Sprache, Brücken-Mapping. |
| **dependency_on_new_foundations** | **Variabel** — kann Migrationen oder Abstimmung Projects↔Finance erzwingen. |

---

## 3. Antworten auf die FPRI9-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nach FMP2P1: noch ein **sinnvoller** Implementierungsblock oder vor allem Cleanup? | Der **FPRI8-default** (Phase-2-Snapshot-Parität) ist **umgesetzt**. Verbleibend ist **kein** gleichwertiger **Default-Major** ohne **neues** Zielbild — Rest ist **optional Polish** oder **bewusst deferierte** FRAA2-Themen. |
| Welche Lücken sind durch genannte Blöcke **niedriger** priorisiert? | **Reporting↔Worklist** (FARW3/4), **Phase-2↔Bundle-Hub** (FMP2B + **FMP2P1**), **Pending-Freigabe** (FPBW3), **Ist-Familien/Vergleich** (FCMB1, FPAV/FPCF/FPAU), **FROAD1-Pakete** (Trend-Summen, Open-Items-Quicklinks, Projects-Review-Links), **Cost-Forecast-UI** (PCFS1). |
| Welche Substreams sind **stark genug zum Pausieren**? | **Management/Phase-2/Snapshot-Navigationsstrang** für diesen Zyklus; **AR-Kern** ohne neues Wave-JSON; **Steering/Trend/Expected** ohne neue kanonische Datenexpansion. |
| Bester **nächster** Finance-Schritt und **Größe**? | Siehe §4 — **Empfehlung: Zyklusabschluss**; **Sekundär: begrenztes Produkt-JSON**, sobald Geschäft Priorität setzt. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **Zyklusabschluss / effektiv fertig** — kein weiterer Pflicht-Finance-Build; nächste Arbeit erst nach **expliziter** Produktpriorität.  
2. **Optional Polish** — Central-Steering-Header ↔ Snapshot Bundle (Parität zu Phase-2).  
3. **Neues begrenztes Produkt-JSON** — z. B. schmales AR-, Boundary-, BvA- oder Trend-Thema **mit** Architektur- und Anker-Regeln.

### Warum die empfohlene Richtung auf Platz 1 steht

**Effektiver Zyklusabschluss** maximiert **semantische Sicherheit** und **Roadmap-Fit**: FMP2P1 hat die **letzte** aus FPRI8 abgeleitete **terminierbare** Lücke geschlossen. Weitere **kleine** Polishes haben **geringen Grenznutzen** (Central Steering ist über VTG weiterhin erreichbar). **Größere** FRAA2-Baustellen ohne neues Mandat wären **Momentum-Implementierung** — ausdrücklich zu vermeiden (globale Regel im JSON).

### Warum die zweitbeste Richtung nicht zuerst kommt

**Reines Cleanup** (Richtung B) ist **zweitrangig**, weil der **sichtbare Kohärenz-Hebel** von FPRI8 bereits gezogen ist; verbleibende Polish-Punkte sind **kosmetisch**.  
**Begrenzter Produkt-Block** (Richtung C) kann **mehr** Geschäftshebel haben, steht aber **nicht** zuerst, weil er **ohne** neues JSON **höheres** Abstimmungs- und **Anker-Mix-Risiko** birgt.

### Bereiche, die vorerst zurückstehen können

- **Großer** AR-**Wave-Major** ohne neues Nutzenstatement.  
- **Treasury**, **Collections-Engine**, **Dunning-Wahrheits-Vereinheitlichung**, **Outflow außerhalb Run-Welt** als **Major ohne Mandat**.  
- **Zweiter** Hub-Redesign- oder **Blending**-Block.

### Größenklassifikation der **Empfehlung**

| Empfehlung | Klassifikation |
|------------|----------------|
| **Kein weiterer verpflichtender Finance-Implementierungsblock für diesen Zyklus; nächste Schritte nur nach neuem JSON oder explizitem Polish-Wunsch** | **Effektiv abgeschlossen für diesen Zyklus** |

### Empfohlener nächster Finance-Schritt und Sekundäroption

| Rolle | Schritt |
|-------|---------|
| **Empfohlen** | **Finance-Block für diesen Zyklus als effektiv abgeschlossen behandeln** — kein weiteres Implementierungs-JSON aus **Rezenz-Bias**; Follow-up nur mit **Produktauftrag**. |
| **Sekundär** | **Begrenztes Implementierungs-JSON** wählen, sobald eine Richtung **klar** priorisiert ist (z. B. schmales AR-, Projects-Boundary-, BvA- oder Trend-Thema **mit** kanonischen Grenzen) — Klassifikation dann typischerweise **bounded follow-up**; **nicht** als Default vor Zyklusabschluss. |

---

## 5. Dritte Richtung / Dringlichkeit

- **Optionaler** **Polish-only**-Zwischenschritt (Central-Steering-Snapshot im Header) bleibt **niedrigste Dringlichkeit** — nur sinnvoll bei explizitem **UX-Kohärenz-Wunsch**.  
- Es gibt **keine** aus dem Repo abgeleitete **dritte**, **dringlichere** Richtung als **neues Produkt-JSON** oder **Zyklusende**; alles andere ist **Untermenge** von Polish oder **deferred Major**.

---

## 6. Verifikation (FPRI9-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen: **Zyklusabschluss (A)** vs. **begrenzter Produkt-Block (C)**; **Polish (B)** als **Untermenge** eingeordnet.  
- **Eine** klare Empfehlung + **Sekundäroption** dokumentiert.  
- **Klassifikation:** **Effektiv abgeschlossen für diesen Zyklus**.  
- **Code:** In diesem Audit **keine** Änderungen — **kein** `npm run lint` / `npm run build` erforderlich (nur bei Code-Änderungen).

---

## 7. Follow-up (nach JSON)

- Entweder **nächstes Implementierungs-JSON** erst **nach** expliziter Produktpriorität **oder** **Finance-Block für den Zyklus schließen**, wenn diese Empfehlung übernommen wird.
