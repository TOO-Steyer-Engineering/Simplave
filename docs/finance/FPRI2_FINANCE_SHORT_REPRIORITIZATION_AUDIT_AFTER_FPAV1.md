# FPRI2 — Finance: Kurz-Repriorisierung nach FPAV1

**Audit-ID:** FPRI2  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung).  
**Bezug:** FRAA2, FPRI1, FPAV1, FARW2, FROAD1, FPIBF1, FCMB1, PCFS1, aktuelle Repo-VTG (`FinanceSectionTree`, Routen).

---

## 1. Was sich seit FPRI1 / FRAA2 am Hebelbild geändert hat

| Ereignis | Wirkung auf Priorisierung |
|----------|---------------------------|
| **FPAV1** | BvA und Actual-Families-Vergleich: projektbezogene AP-/FEPR-Ist sind für **explizit allokierte** Zeilen kanonisch nutzbar; tote „unsupported“-Flags entfernt; Copy/i18n angepasst. Der in FRAA2 genannte **`canonical_source_gap`-Punkt „BvA-Projektfilter für AP/FEPR nicht kanonisch“** ist damit für den **befüllten `project_id`-Pfad** adressiert (ohne Heuristik). |
| **FARW2** (vor/nach FPRI1 je nach Zeitachse im Repo) | Open Items: **Sortierung**, **Ergebniszeile** (Anzahl + Summe bei einer Währung), **Schnellzugriffe** — weiterhin ohne Collections-Engine. Der FPRI1-**Primärkandidat** „FARW-Follow-through“ ist **materialisiert**, nicht nur geplant. |
| **FROAD1** | Trend/Outflow-Fenstersummen, weitere Open-Items-Quicklinks, Projects-**Finance-Review-Links** — FRAA2-Paket A/B/C in begrenzter Form bereits gefahren. |
| **FPIBF1 / PCFS1** | Boundary-Freigabe-Sichtbarkeit bzw. Cost-Forecast-UI-Stabilisierung — cross-module bzw. Projects-Read bleiben **foundation–minimal_operational**, ohne neue Ausführungswahrheit. |

**Fazit:** Das in FPRI1 als **zweitbeste** genannte Paket (**gezielte BvA-Kanon-Erweiterung für AP/FEPR/Projekt**) ist durch **FPAV1** weitgehend **abgehakt**. Das als **erstbest** genannte **FARW-Follow-through** ist durch **FARW2** (und Teile von FROAD1 Paket B) **bereits umgesetzt**. Damit ist **Momentum allein** („noch einmal dasselbe wie FPRI1“) **kein** valider Auswahlmechanismus mehr.

---

## 2. Vergleich: zwei plausible nächste Major-Richtungen

### Richtung A — Management / Analytics / Trend (Steering, Trend-Vergleich, kohärente Lesepfade)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch** für Führung und Querschnitt: FRAA2 listet Trend/Outflow noch als **Roadmap #1**; **Vollständigkeit außerhalb der Run-Welt** bleibt bewusst **deferred** — kontrollierte Schritte (z. B. konsistente Zeiträume, Fenster-KPIs, Executive-Dashboard-Kohärenz, Receivables-vs-Liabilities-**Leselogik**) liefern sichtbaren Mehrwert **ohne** neue Ist-Familie. |
| **architectural_readiness** | **Mittel bis hoch:** Muster aus FROAD1/FTOG1 (kanonische Serie, keine Vermischung) existieren; Erweiterungen müssen **Scope-Labels** und **Zeitanker** strikt einhalten. |
| **semantic_risk** | **Mittel:** Risiko steigt, sobald „eine Zahl für alles“ oder neue Datenquellen ohne eigenes Modus-Design eingeführt würden — im **begrenzten** Paket jedoch beherrschbar. |
| **dependency_on_new_foundations** | **Niedrig bis mittel:** meist UI/Loader-Kohärenz auf bestehenden Quellen. |
| **user_visible_value** | **Hoch** für Executive- und Management-Nutzer; **mittel** für reine operative Debitoren-Rollen, wenn nicht explizit Open-Items betroffen. |
| **fit_with_current_roadmap_state** | **Sehr gut** zu FRAA2 #1; FPAV1 hat **diesen** Strang nicht ersetzt. |

### Richtung B — Operative AR / Open Items (dritte Welle jenseits FARW2)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch** für **tägliche Einzugsarbeit**, solange neue Features **kanonische Felder** nutzen (z. B. Kunden-Aggregation, Aging-Buckets aus `due_date`/Betrag, bessere Verzahnung **Receivables Reporting ↔ Open Items**). |
| **architectural_readiness** | **Hoch:** `listOpenItems`, Export, Sort, Saved Views sind etabliert (FARW1/2). |
| **semantic_risk** | **Niedrig bis mittel**, solange **kein** Collections-/Scoring-Schein entsteht; **Anstieg**, sobald Mahn-Brücken **ohne** Mapping vereinheitlicht werden (FRAA2: Dunning-Thema). |
| **dependency_on_new_foundations** | **Niedrig** für reine Leseflächen; **hoch**, falls „eine Dunning-Wahrheit“ anvisiert wird. |
| **user_visible_value** | **Sehr hoch** für AR-Operatoren. |
| **fit_with_current_roadmap_state** | FRAA2 #2 ist durch FARW2 **teilweise** bedient; eine **dritte Welle** ist sinnvoll, wenn Produkt **Debitoren-Alltag** vor **Steering-Tiefe** priorisiert. |

### Dritte Richtung (kurz)

**Tiefe Finance↔Projects-Workflow-Engine** (über FPIBF1 hinaus) und **Treasury/Reconciliation**: weiterhin **nicht** als nächster **kurzer, sauberer** Major-Block empfohlen (FPRI1-Logik unverändert; semantisches und Architektur-Risiko).

---

## 3. Antworten auf die FPRI2-Primärfragen

| Frage | Antwort |
|-------|---------|
| Höherer nächster Schritt: **Management/Analytics**, **Workflow/Boundary**, oder **anders**? | **Management/Analytics (Richtung A)** hat nach FPAV1+FARW2 das **bessere Verhältnis** aus **Roadmap-Fit (FRAA2 #1)**, noch **nicht ausgeschöpfter** kontrollierbarer Vertiefung und **klarer Grenzziehung** gegenüber Collections/Treasury. **Workflow/Boundary** nur bei expliziter Produktvorgabe **vor** Analytics. |
| Welche Lücken sind durch FPAV1 **niedriger** priorisiert? | **BvA-Projekt + AP/FEPR** als „fehlender Kanon“ für den Allokationspfad; **FPRI1-Sekundäroption** in dieser Form. |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major-Schritt)? | **FCMB1/BvA-Grundmodi** (als neuer Großblock), **FPIBF1-Umfang** für Freigabe-Transparenz, **FPAV1-Umfang** für Projekt+AP/FEPR in BvA/Vergleich, **FARW2-Umfang** für Sort/Summary/Quicklinks — jeweils für **den nächsten** Major, nicht für kleine Fixes. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **Management / Analytics / Trend (Steering, Trend-Vergleich, ggf. Receivables-vs-Liabilities-/Cash-In-vs-Out-Lesepfade)** — kontrollierte, kanonisch gebundene Vertiefung.  
2. **Operative AR / Open Items (FARW „Welle 3“)** — Kunden-/Aging-Sichten oder Reporting-Kohärenz, **ohne** Collections-Engine.  
3. (Nachrangig) **Tiefe Boundary-/Workflow-** oder **Treasury-** Major-Blöcke.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen:** **Management / Analytics / Trend (kanonisch begrenzt)** — FPAV1 und FARW2 haben **BvA-Projekt-AP/FEPR** und **Open-Items-Operativa** zuletzt **deutlich** vorangebracht; der in FRAA2 noch oben stehende Strang **Trend/Outflow/Management-Sicht** hat **vergleichsweise mehr** „noch nicht ausgeschöpfte“ **Roadmap-Luft** bei **gleichbleibend dokumentierbaren** Grenzen (kein Blending, keine neue Ist-Familie ohne Modus).

### Warum die zweitbeste Richtung nicht zuerst kommt

**FARW Welle 3** ist **zweitbeste Option**: sehr hoher **operativer** Wert und **technisch** gut vorbereitet, aber **FARW2** hat den **schnellen** ROI aus Sortierung/Summary/Schnellzugriffen **bereits** geholt; der nächste AR-Sprung sollte **explizit** gegen **Dunning-Mapping-Risiko** und **Collections-Vermeidung** abgegrenzt werden — oder **nach** einer Management/Analytics-Iteration kommen, wenn Steering **Priorität** hat.

### Bereiche, die vorerst zurückstehen können

- **Erneuter** großer Block nur **BvA-Projekt+AP/FEPR** (Kern ist mit FPAV1 gesetzt).  
- **Große** Workflow-/Delegations-Engine Finance↔Projects.  
- **Treasury/Reconciliation** als Major.  
- **Heuristische** Projekt-Zuordnung oder **Ist-Vermischung** über Familien.

### Empfohlener nächster Major Block und Sekundäroption

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlen** | **Management / Analytics / Trend — kontrollierte Vertiefung nach FRAA2 #1** (z. B. Kohärenz Central Steering ↔ Trend-Vergleich, weitere **lesende** KPIs/Fenster auf **derselben** kanonischen Outflow-/Reporting-Basis, klar beschriftete Grenzen — kein Treasury, kein Blending). |
| **Sekundär** | **Operative AR / Open Items — FARW Welle 3** (z. B. Kunden-/Bucket-Sichten oder Abgleich Receivables Reporting ↔ Open Items, strikt kanonisch, ohne Collections-Engine). |

---

## 5. Definition of Done (FPRI2-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen (**inkl.** Management/Analytics).  
- **Eine** klare Empfehlung und **eine** Backup-Option dokumentiert.  
- Keine Codeänderungen in diesem Audit — **kein** Lint/Build-Pflichtlauf für FPRI2.

---

## 6. Follow-up (laut FPRI2-JSON)

Implementierungs-JSON für den **empfohlenen** Major Block (**Management/Analytics/Trend, kanonisch begrenzt**) erstellen; bei klarer Produktfokussierung auf Debitoren-Alltag die **sekundäre** FARW-Welle 3 wählen.
