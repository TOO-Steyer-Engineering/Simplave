# FPRI7 — Finance: Kurz-Repriorisierung nach FMP2B

**Audit-ID:** FPRI7  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung in diesem Block).  
**Bezug:** FRAA2, FPRI6, **FMP2B**, FMP2A1, FPBW3, FARW3, FMAT1, FCMB1, FPAV1/FPCF1/FPAU1, PCFS1; Repo-Realität per Stichprobe (`finance/**`, `projects/**`, `lib/finance/**`).

---

## 1. Aktueller Stand nach FMP2B (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **FMP2B** | **Umgesetzt:** Snapshot-Bundle nutzt **`FinancePhase2ManagementHubStrip`** + **`buildPhase2ManagementHubHrefs`**; **`financeSnapshotBundleQueryToCentralSteeringQueryForPhase2Hub`** gleicht Bundle-GET und Hub-Serialisierung ab (inkl. `grain`); Sektion-4-`hrefs` aus demselben Builder; Tests `finance-snapshot-bundle-phase2-hub-coherence.test.ts` (siehe `docs/finance/FMP2B_FINANCE_MANAGEMENT_PHASE2_CONTROLLED_FOLLOW_UP.md`). |
| **FMP2A1-Kern** | Unverändert: Hub auf sechs Kernseiten + Trend-Mapping. |
| **FPBW3** | Pending-Projektfreigabe: Projects read-only + Finance-Liste `approvalPending` — weiterhin der jüngste Boundary-Meilenstein für diesen Use Case. |
| **FARW3** | Open-Items-Aging/Exposure + Reporting-Coherence; **kein** Collections-Produkt (FRAA2). |
| **FRAA2-Dauerbaustellen** | Treasury, vollständige Collections, Dunning-Mapping, Outflow außerhalb Run-Welt — **nicht** als nächster Default ohne enges JSON. |

**Hebelverschiebung:** FPRI6 hatte **FMP2B** vor **FARW4** gesetzt — **FMP2B ist geliefert**. Der in FMP2B **bewusst zurückgestellte** Management-Feinschliff (u. a. Snapshot-Bundle-Rücklink nur teilweise vorhanden, keine zusätzliche Phase-2-KPI-Zeile) ist **klein** und **technisch** — die **größte offene Roadmap-Hebel-Lücke** aus FPRI6-Sekundärem (**FARW4 / AR-Open-Items**) rückt **ohne neues Produktziel für Boundary** wieder in den Vordergrund.

---

## 2. Vergleich: plausible nächste Schritte (JSON-Pflicht)

### Richtung A — **Nicht-Management:** enge **AR / Open-Items**-Iteration (**FARW4** o. ä.)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch** für Forderungs-/Liquiditäts-Ops, wenn der Scope **kanonische** Open-Items-/Reporting-Zeilen bleibt (**ohne** Collections-Motor). |
| **architectural_readiness** | **Hoch** (FARW1–3-Basis, klare Loader-Grenzen). |
| **semantic_risk** | **Mittel** — steigt bei Annäherung an **Mahn-/Dunning-Wahrheit** oder **Collections-Semantik**; im JSON **explizit ausschließen**. |
| **dependency_on_new_foundations** | **Niedrig** bei Aggregationen/UX auf bestehenden `OpenItemRow`-Pfaden. |
| **user_visible_value** | **Hoch** für operative Nutzergruppe. |
| **fit_with_current_roadmap_state** | FRAA2 / FROAD1: operative AR-Schicht bleibt **intentional** next wave nach Lesereife. |

### Richtung B — **Management / Phase-2:** **Polish / kleiner Follow-up** (FMP2B-Nacharbeit)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Niedrig bis mittel** — vor allem **Kohärenz** (z. B. Snapshot-Bundle-Link auf **RvL/Cash/Trend/Expected** wie schon auf Management Layer; ungenutzte `snapshotBundle.nav*`-Keys bereinigen). |
| **architectural_readiness** | **Sehr hoch** — reine UI/Navigation/i18n. |
| **semantic_risk** | **Sehr niedrig** — keine neuen monetären Wahrheiten. |
| **dependency_on_new_foundations** | **Keine**. |
| **user_visible_value** | **Mittel** für Power-User-Konsistenz, **geringer** als FARW4 für Ops. |
| **fit_with_current_roadmap_state** | Schließt FMP2B-„Restliste“ sichtbar ab; **kein** Ersatz für inhaltliche AR-Hebel. |

### Richtung C — Dritte Richtung (kurz)

- **Weiterer Finance↔Projects-Boundary-Block:** nur mit **neuem** Produktziel; FPBW3 hat den **Pending-Freigabe**-Pfad bedient — **nicht** als Default-Next.  
- **BvA / Actual-Families-Projekttiefe / kanonische Lücken:** **hoher** Abstimmungsbedarf — **eigenes** JSON.  
- **Trend-/Outflow-Erweiterung:** weiterhin nur **kanonisch** und klar abgegrenzt — nachrangig zu FARW4, wenn Ops-Priorität hoch ist.

---

## 3. Antworten auf die FPRI7-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nach FMP2B: Management-Follow-up, FARW4, Boundary oder vor allem Polish? | **Höchster inhaltlicher Hebel:** **FARW4 (enge AR/Open-Items-Welle)** — **Management-Polish** aus FMP2B-Restliste ist **sinnvoll**, aber **sekundär** und eher **klein/bounded** oder **Cleanup**. |
| Welche Lücken sind durch FARW3, FMAT1, FMP2A1, **FMP2B**, FPBW2, FPBW3, FPAV1/FPCF1/FPAU1 **niedriger** priorisiert? | **Snapshot↔Hub-Drift** (FMP2B); **Phase-2-Navigationsduplikat** zum FMP2A1-Hub auf Bundle-Seite (FMP2B); **Pending-Freigabe-Review-Pfad** (FPBW3); **Open-Items-Aging/Exposure in-Ansicht** (FARW3); **generischer Projekt→Rechnungsliste** (FPBW2). |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major)? | **FMP2A1+FMP2B-Kern** für zentrale Phase-2-/Bundle-Kohärenz — **kein** weiterer großer „Hub-Redesign“-Major ohne neues Ziel; **FPBW3-Kern** für den genannten Boundary-Use Case. |
| Bester nächster Finance-Block — **Major** vs. **klein**? | **Empfohlen: FARW4** als **begrenzter Follow-up / Mini-Block** (operativ hochwirksam); **kein** „Mega-Major“ nötig, wenn das JSON **schmal** bleibt. Polish-Option ist **Cleanup/kleiner bounded Follow-up**. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **FARW4 — enge AR-/Open-Items-Iteration** (ohne Collections-Engine, ohne Dunning-Wahrheitsvereinheitlichung; **eigenes** schmales JSON).  
2. **FMP2C / FMP2-Polish — Management-Oberflächen-Feinschliff** (Snapshot-Bundle-Rücklink-Parität auf fehlenden Phase-2-Seiten, optional i18n-Aufräumen ungenutzter Bundle-Nav-Keys).  
3. (Nachrangig) **Kontrollierte Trend-/BvA-Ergänzung** nur mit klarem Kanon und **ohne** Anker-Mix.

### Warum die empfohlene Richtung auf Platz 1 steht

**FARW4** liefert nach abgeschlossenem **FMP2B** den **stärksten** Wechsel zu **neuer Nutzergruppe und operativem Mehrwert** bei **guter** architektonischer Basis und **beherrschbarem** Risiko — **sofern** der Scope **Mahn/Collections** und **Dunning-Mapping** **ausdrücklich** meidet.

### Warum die zweitbeste Richtung nicht zuerst kommt

**Management-Polish (FMP2B-Rest)** ist **zweitbeste Option:** technisch **sauber** und **risikoarm**, aber **geringerer Geschäftshebel** als eine **fokussierte** AR-Welle; eignet sich als **Parallel- oder Folge-Cleanup**, nicht als Ersatz für FARW4 bei **Ops-Priorität Forderungen**.

### Bereiche, die vorerst zurückstehen können

- **Großer** weiterer **Phase-2/Management-Hub**-Block „aus Momentum“.  
- **Boundary-Major** ohne neues Produktziel (nach FPBW3).  
- **Treasury**, **Dunning-Mapping**, **Collections-Engine**.

### Größenklassifikation des empfohlenen nächsten Schritts

| Empfehlung | Klassifikation |
|------------|----------------|
| **FARW4** (primär) | **Begrenzter Follow-up / Mini-Block** (fachlich stark; **nicht** zwingend ein „Full Major“-Footprint, wenn JSON **eng** gehalten wird). |
| **FMP2-Polish** (sekundär) | **Cleanup / sehr kleiner bounded Follow-up**. |

### Empfohlener nächster Finance-Block und Sekundäroption

| Rolle | Block |
|-------|--------|
| **Empfohlen** | **FARW4 — enge AR-/Open-Items-Welle** (kanonische Leseverbesserungen auf bestehender Worklist-/Reporting-Basis; Scope im JSON fixieren). |
| **Sekundär** | **FMP2-Polish** — Snapshot-Bundle-Rücklink-Kohärenz auf den übrigen Phase-2-Seiten + optional i18n-Bereinigung. |

---

## 5. Verifikation (FPRI7-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen: **Nicht-Management AR (A)** vs. **Management/Polish (B)**; **dritte Richtung (C)** kurz.  
- **Eine** klare Empfehlung, **eine** Sekundäroption, **Klassifikation** Major vs. bounded vs. cleanup.  
- **Keine** Code-Änderungen in diesem Audit — **kein** `npm run lint` / `npm run build` erforderlich.

---

## 6. Follow-up (nach JSON)

- Implementierungs-JSON für **FARW4** (empfohlen) erstellen; **FMP2-Polish** bei technischer Priorität oder als kleines Parallel-Bundle.
