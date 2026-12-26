# FPRI8 — Finance: Kurz-Repriorisierung nach FARW4

**Audit-ID:** FPRI8  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung in diesem Block).  
**Bezug:** FRAA2, FPRI7, **FARW4**, FMP2B, FPBW3, FARW3, FMAT1, FCMB1, FPAV1/FPCF1/FPAU1, PCFS1; Repo-Stichprobe (`finance/**`, `projects/**`, `lib/finance/**`).

---

## 1. Aktueller Stand nach FARW4 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **FARW4** | **Umgesetzt:** Receivables Reporting — Summary-KPIs als Links zu Open Items (alle offen / überfällig); Operations-Strip **`dueSlice=due_soon`**; **`summaryDrillHint`** mit ehrlicher Abgrenzung Row-Cap/CSV; Open Items — FARW4-Kohärenzzeile zum Reporting (siehe `docs/finance/FARW4_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_WAVE_4.md`). |
| **FARW1–3** | Worklist, Sort, Saved Views (Plus), Aging/Exposure in-Ansicht, Reporting-Coherence — **weiterhin tragfähig**. |
| **FMP2A1 + FMP2B** | Phase-2-Hub konsistent; Snapshot-Bundle nutzt `FinancePhase2ManagementHubStrip` + Query-Parität. |
| **FPBW3** | Pending-Projektfreigabe: read-only in Projects, Ausführung in Finance — **abgeschlossen** für diesen Use Case. |
| **FRAA2-Dauerbaustellen** | Treasury, Collections-Engine, Dunning-Mapping, Outflow außerhalb Run-Welt — **ohne** enges JSON nicht als nächster Default. |

**Hebelverschiebung:** FPRI7 hatte **FARW4** als **Top-1** empfohlen — **geliefert**. Die **operative AR/Open-Items-Schicht** hat damit einen weiteren **sichtbaren** Reporting↔Worklist-Handoff; ein **sofortiger** weiterer AR-„Wave-5“-Major ohne neues Zielbild hat **geringeren Grenznutzen** als **offene, kleine** Management-/Navigationsreste aus **FMP2B**.

---

## 2. Vergleich: plausible nächste Schritte (JSON-Pflicht)

### Richtung A — **Management / Phase-2: finaler Polish** (FMP2B-Nacharbeit)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Niedrig bis mittel** — vor allem **Konsistenz** und **Weniger Reibung** für Power-User. |
| **architectural_readiness** | **Sehr hoch** — reine UI/Navigation, gleiche Query-Serialisierung wie bestehende Phase-2-Seiten. |
| **semantic_risk** | **Sehr niedrig** — keine neuen monetären Wahrheiten. |
| **Konkret (Repo):** Nur **Management Layer Phase 2** verlinkt im Header explizit zum **Snapshot Bundle** (`grep` auf `Routes.finance.snapshotBundle` in `**/finance/**/page.tsx`); **Trend, Expected Cash, RvL Phase 2, Cash Phase 2** haben diesen **Einstieg nicht** — FMP2B-Doku hatte das bereits als **Rückstellung** genannt. |

### Richtung B — **Nicht-Management:** begrenzter **Boundary-/Review-Rest** oder **BvA-/Trend-Leseschritt**

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel**, **wenn** Produkt ein **neues** Boundary-Ziel benennt (nach FPBW3 ist der Pending-Freigabe-Pfad bedient). **BvA/Trend** nur mit **kanonischem** JSON und klar getrennten Ankern. |
| **architectural_readiness** | **Mittel** (BvA/Trend: Anker-Mix-Risiko) bis **mittel-hoch** (neuer schmaler Boundary mit vorhandenem Read-Model). |
| **semantic_risk** | **Mittel** bis **hoch**, sobald Ist-Familien oder Monats- vs. Steering-Anker **verschwimmen**. |

### Richtung C — Dritte Richtung (kurz)

- **Weitere AR-Welle (FARW5):** nur mit **neuem** schmalen Nutzen (z. B. gespeicherte Views-Ergänzung, Export-Hygiene) — **nicht** automatisch Priority-1 nach FARW4.  
- **Reines Cleanup:** ungenutzte `finance.snapshotBundle.nav*` i18n-Keys (nach FMP2B Header-Umstellung) — **niedriger Hebel**, kann an **Polish-Bundle** hängen.

---

## 3. Antworten auf die FPRI8-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nach FARW4: Management-Polish, Boundary-Rest oder vor allem Cleanup? | **Höchster „nächster sinnvoller Schritt“** bei **gleichzeitig niedrigem Risiko:** **Management/Phase-2-Polish** (Snapshot-Bundle-Rücklink-Parität) + optional **i18n-/UI-Cleanup** — klassisch **cleanup/polish** bzw. **sehr kleiner bounded Follow-up**. |
| Welche Lücken sind durch FARW3, **FARW4**, FMAT1, FMP2A1, FMP2B, FPBW2, FPBW3, FPAV1/FPCF1/FPAU1 **niedriger** priorisiert? | **Reporting↔Worklist-Summary-Drill** (**FARW4**); **Due-soon-Schnellzugriff** vom Reporting; **FARW3**-Aging/Exposure in der Worklist; **Phase-2↔Bundle-Hub-Kohärenz** (**FMP2B**); **Pending-Freigabe-Transparenz** (**FPBW3**). |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major)? | **AR/Open-Items-Kern** für diesen Zyklus — **kein** weiterer großer AR-Block ohne **neues** JSON-Ziel; **zentrale Phase-2/Bundle-Navigation** als Major **erledigt** — nur noch **Rest-Polish**. |
| Bester nächster Schritt — **Major / bounded / cleanup**? | **Empfohlen: cleanup/polish** (bzw. **minimal bounded**), s. §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **FMP2-Polish — Snapshot-Bundle-Rücklink** auf **Trend & Comparison**, **Expected Cash**, **Receivables vs Liabilities Phase 2**, **Cash-In vs Cash-Out Phase 2** (analog Management Layer; gleiche `serializeCentralSteeringQuery`/Filter-QS wie dort). Optional: **ungenutzte** Snapshot-Bundle-Nav-i18n bereinigen.  
2. **Produktgebundener schmaler Boundary-/BvA-/Trend-Block** — nur mit **eigenem** JSON; **nicht** als Default ohne Zielvorgabe.  
3. (Nachrangig) **FARW5** nur bei **neuem** engen AR-Nutzen.

### Warum die empfohlene Richtung auf Platz 1 steht

**FMP2-Polish** schließt eine **dokumentierte FMP2B-Lücke** mit **minimalem** Scope, **höchster** Readiness und **niedrigstem** semantischen Risiko — nach **FARW4** ist das **bessere** „nächste Kachel“ als ein **weiterer** AR-Major **ohne** neues Problemstatement.

### Warum die zweitbeste Richtung nicht zuerst kommt

**Neuer Boundary-/BvA-/Trend-Block** ist **zweitbeste Option:** kann **mehr** Geschäftshebel haben, aber **nur** mit **explizitem** Produkt-JSON und **höherem** Abstimmungsaufwand; **ohne** dieses Ziel ist **Polish** **terminierbarer** und **sicherer**.

### Bereiche, die vorerst zurückstehen können

- **Großer** weiterer **AR-Wave-Major** direkt nach FARW4.  
- **Treasury**, **Dunning-Wahrheits-Vereinheitlichung**, **Collections-Engine**.  
- **Blinder** zweiter **Hub-Redesign**-Block.

### Größenklassifikation des empfohlenen nächsten Schritts

| Empfehlung | Klassifikation |
|------------|----------------|
| **FMP2-Polish** (Snapshot-Rücklink + optional i18n) | **Cleanup / Polish** (max. **sehr kleiner bounded follow-up**, kein Major). |

### Empfohlener nächster Finance-Schritt und Sekundäroption

| Rolle | Schritt |
|-------|---------|
| **Empfohlen** | **FMP2-Polish** — Snapshot-Bundle-Einstieg auf den **fehlenden** Phase-2-Seiten + optional tote Übersetzungskeys. |
| **Sekundär** | **Schmaler produktdefinierter Block** (Boundary **oder** BvA **oder** Trend) mit **eigenem** Implementierungs-JSON. |

---

## 5. Verifikation (FPRI8-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen: **Management/Polish (A)** vs. **Nicht-Management bounded (B)**; **dritte Richtung (C)** kurz.  
- **Eine** Empfehlung, **eine** Sekundäroption, **Klassifikation** Major vs. bounded vs. cleanup/polish.  
- **Keine** Code-Änderungen in diesem Audit — **kein** `npm run lint` / `npm run build` erforderlich.

---

## 6. Follow-up (nach JSON)

- Implementierungs-JSON für **FMP2-Polish** erstellen; alternativ JSON für **sekundären** fachlichen Block, sobald Produkt den Scope fixiert.
