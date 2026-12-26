# FPRI3 — Finance: Kurz-Repriorisierung nach FMAT1

**Audit-ID:** FPRI3  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung).  
**Bezug:** FRAA2, FPRI2, FMAT1, FARW2, FCMB1, FPCF1/FPAU1/FPAV1, FPIBF1, PCFS1; Repo-Realität (`central-steering`, `trend-comparison`, `FinancePrimaryCashInWindowSummary`, `open-items`, BvA/Actual-Families, VTG).

---

## 1. Aktueller Stand nach FMAT1 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **Management / Trend / Central Steering** | **FMAT1** ergänzt: **Cash-In-Fenstersumme** (gleiche Bucket-Basis wie Primary-Balken), **bidirektionale Links** Executive-Dashboard ↔ Trend-Hub mit bestehenden Query-Serialisierungen; Grenzen in i18n explizit (kein Treasury, keine Vermischung mit Vendor-Run-Outflow). |
| **Outflow / Trend** | FROAD1/FTOG1-Muster bleibt: **Outflow-Fenstersumme** + Scope-Gap-Texte unverändert; FMAT1 **symmetrisiert** nur die **Cash-In-Seite** der Lesbarkeit. |
| **BvA / Actual-Families / Projekt-AP-FEPR** | **FPAV1** + FPCF1/FPAU1: für gesetztes `project_id` **abgeschlossen** im dokumentierten Umfang; kein neuer Major-Druck aus diesem Gap für den **nächsten** Block. |
| **Open Items / AR (FARW2)** | **FARW2** liefert Sortierung, Ergebniszeile, Schnellzugriffe — **ohne** Collections-Engine; **FARW „Welle 3“** ist in FRAA2/FPRI2 weiterhin als nächste **operative** Vertiefung denkbar. |
| **Finance ↔ Projects** | **FPIBF1** + Review-Links: Freigabe-/Read-Pfad **sichtbar**; tiefe Workflow-Engine bleibt **out of scope** für kurze Blöcke. |
| **Cost Forecast (Projects)** | **PCFS1**: UI-Stabilisierung erledigt; keine neue Ökonomie-Engine. |

**Hebelverschiebung durch FMAT1:** Der in **FPRI2** priorisierte Strang **„Management/Analytics/Trend — kontrollierte Vertiefung“** hat mit **FMAT1** einen **konkreten, sichtbaren** Schritt erhalten (Cash-In-Fenster + Navigations-Kohärenz). Der **nächste inkrementelle** Gewinn **auf derselben Achse allein** ist damit **kleiner** als vor FMAT1; **Momentum** auf unmittelbar **weitere** reine Steering/Trend-Mini-Iterationen rechtfertigt **nicht** automatisch den nächsten **Major** Block.

---

## 2. Vergleich: zwei plausible nächste Major-Richtungen (Pflicht laut JSON)

### Richtung A — FARW Welle 3 (Operative AR / Open Items über FARW2 hinaus)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch** für **tägliche Debitorenarbeit**, wenn die nächste Stufe **nur** auf `listOpenItems` / kanonischen AR-Feldern aufsetzt (z. B. Kundenaggregation, Aging-Sichten aus `due_date`/`open_amount_cents`, klar begrenzte **Brücke** zu Receivables-Reporting — **ohne** Collections-Produkt). |
| **architectural_readiness** | **Hoch:** FARW1/2-Loader, Export, Sort, Saved Views, CSV-Preamble sind etabliert. |
| **semantic_risk** | **Niedrig bis mittel**, solange **keine** „eine Mahn-/Dunning-Wahrheit“ ohne FRAA2-Mapping-Alignment gebaut wird; **mittel bis hoch**, falls Dunning-Brücken vereinheitlicht werden sollen. |
| **dependency_on_new_foundations** | **Niedrig** für reine Leseflächen und Aggregationen über bestehende Zeilen. |
| **user_visible_value** | **Sehr hoch** für AR-Operatoren. |
| **fit_with_current_roadmap_state** | **FRAA2** positioniert operative AR-Schicht weiterhin als **hochwertige** Ergänzung; **FMAT1** ersetzt **nicht** Open-Items-Tiefe. |

### Richtung B — Weitere Management-/Vergleichs-Vertiefung (Steering, Trend, Phase-2-Leseflächen, Reporting-Hubs)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel bis hoch** für Führungsnutzer: z. B. **Receivables vs. Liabilities Phase 2**, **Management Layer Phase 2**, **Expected Cash Flows** — streng **lesend**, mit **gleichen Fenster-/Label-Regeln** wie FMAT1/FTOG1. |
| **architectural_readiness** | **Mittel:** Seiten existieren; jede Erweiterung braucht weiterhin **explizite** Zeitanker und **kein** Blending über Ist-Familien. |
| **semantic_risk** | **Mittel:** Steigt bei „Management-Gesamtzahl“ oder Datenexpansion **außerhalb** der kanonisch dokumentierten Welt (FRAA2 **deferred_semantics**). |
| **dependency_on_new_foundations** | **Niedrig bis mittel** für UI/Kohärenz; **hoch**, falls neue Datenfamilien. |
| **user_visible_value** | **Hoch** für Management; **mittel** für reine AR-Liste-Nutzer. |
| **fit_with_current_roadmap_state** | Passt zu **FRAA2 #1**-Restagenda; **nach FMAT1** ist der **schnellste** Kohärenz-Sprung auf dieser Achse **bereits** teilweise realisiert. |

### Dritte Richtung (kurz)

**Treasury/Reconciliation**, **einheitliche Dunning-Mapping-Wahrheit**, **große Finance↔Projects-Workflow-Engine:** weiterhin **nicht** als nächster **kompakter** Major-Block (FRAA2/FPRI2-Logik).

---

## 3. Antworten auf die FPRI3-Primärfragen

| Frage | Antwort |
|-------|---------|
| Höherer nächster Schritt: **FARW 3**, **weitere Management-/Vergleichs-Vertiefung**, oder **anders**? | **FARW Welle 3** hat **nach FMAT1** das **bessere Verhältnis** aus **neuem** operativen Hebel und **architektonischer** Reife, weil FMAT1 den **unmittelbaren** Management/Trend-Kohärenz-Sprung **bereits** geliefert hat. |
| Welche Lücken sind durch FMAT1 und Vorläufer **niedriger** priorisiert? | **Symmetrische Cash-In-Fenster-Zeile** neben Outflow; **fehlender** direkter Link Executive ↔ Trend-Hub für dasselbe Fenster — **adressiert**. **BvA-Projekt+AP/FEPR** (FPAV1) — kein wiederholter Major-Fokus nötig. |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major-Schritt)? | **FMAT1-Umfang**; **FPAV1-Kern** für dokumentierten Projekt-Allokationspfad; **FARW2-Kern** (Sort/Summary/Quicklinks) — nicht „fertig“ im Produkt-sinne, aber **nicht** sofort erneut derselbe Block-Typ ohne neue Zieldefinition. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **FARW Welle 3** — operative AR/Open-Items-Vertiefung auf kanonischer Basis (ohne Collections-Engine).  
2. **Weitere Management-/Vergleichs-Vertiefung** — Phase-2-/Reporting-Lesepfade, konsistente Fenster & Labels (ohne Treasury, ohne Ist-Blending).  
3. (Nachrangig) **große** Boundary-/Treasury-/Dunning-Mapping-Blöcke.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen:** **FARW Welle 3 (operative AR / Open Items)** — **höchster** zusätzlicher Nutzen für den **Debitoren-Alltag** bei **klar abgrenzbarem** Scope auf bestehenden Open-Items-/Reporting-Pfaden; **FMAT1** hat **diesen** Nutzerpfad **nicht** substituiert, wohl aber den **Steering/Trend**-Pfad **bereits** verbessert.

### Warum die zweitbeste Richtung nicht zuerst kommt

**Weitere Management-/Vergleichs-Vertiefung** ist **zweitbeste Option**: weiterhin sinnvoll für Führungsrollen, aber der **jüngste** kontrollierte Schritt (**FMAT1**) hat die **Management/Trend-Kohärenz** bereits **material** angehoben; der **nächste** Schritt auf dieser Achse sollte **größer** oder **anders gelagert** sein (z. B. Phase-2-Querschnitt), um **nicht** in **zu kleine** Iterationen zu verfallen — oder **nach** FARW3 kommen, wenn operative AR **Priorität** hat.

### Bereiche, die vorerst zurückstehen können

- **Unmittelbare** Wiederholung **nur** „noch ein Steering/Trend-Strip“ ohne neue fachliche Kante.  
- **Erneuter** großer **BvA-Projekt+AP/FEPR**-Block (Kern mit FPAV1 gesetzt).  
- **Treasury/Reconciliation** und **vollständige** Collections-Engine.

### Empfohlener nächster Major Block und Sekundäroption

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlen** | **FARW Welle 3 — Operative AR / Open Items** (kanonisch begrenzt: z. B. Kunden-/Aging-Lesesichten oder abgestimmte Receivables-Reporting-**Kohärenz** mit Open Items — **ohne** Collections-Engine, **ohne** Dunning-Mapping-Scheinlösung). |
| **Sekundär** | **Weitere Management-/Vergleichs-Vertiefung** (z. B. Phase-2- oder Reporting-Hub mit **expliziten** Zeitankern und Scope-Labels, im Sinne von FRAA2 #1 — **kein** Blending, **kein** Treasury). |

---

## 5. Definition of Done (FPRI3-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen — **inkl.** **FARW Welle 3** und **weitere Management-/Vergleichs-Vertiefung**.  
- **Eine** klare Empfehlung und **eine** Backup-Option dokumentiert.  
- **Keine** Codeänderungen in diesem Audit — **kein** verpflichtendes `npm run lint` / `npm run build` für FPRI3.

---

## 6. Follow-up (laut FPRI3-JSON)

Implementierungs-JSON für den **empfohlenen** Major Block (**FARW Welle 3**) erstellen; bei klarer Management-Priorität die **sekundäre** Option wählen.

## References

- `docs/finance/FPRI2_FINANCE_SHORT_REPRIORITIZATION_AUDIT_AFTER_FPAV1.md`
- `docs/finance/FMAT1_FINANCE_MANAGEMENT_ANALYTICS_TREND_CONTROLLED_DEEPENING.md`
- `docs/finance/FRAA2_FINANCE_COMPACT_MATURITY_AND_REMAINING_GAPS_REAUDIT.md`
- `docs/finance/FARW2_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_FOLLOW_THROUGH.md`
