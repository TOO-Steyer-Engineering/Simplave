# FPRI5 — Finance: Kurz-Repriorisierung nach FMP2A1 und FPBW2

**Audit-ID:** FPRI5  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung in diesem Block).  
**Bezug:** FRAA2, FPRI4, **FMP2A1**, **FPBW2**, FARW3, FMAT1, FCMB1, FPIBF1/FPAV1/FPCF1/FPAU1, PCFS1; Repo-Realität per Stichprobe (`finance/**`, `projects/**`, `lib/finance/**`, `lib/projects/**`).

---

## 1. Aktueller Stand nach FMP2A1 und FPBW2 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **Management / Phase-2 / Trend (FMP2A1)** | **Umgesetzt:** gemeinsamer **Phase-2-Hub** (`buildPhase2ManagementHubHrefs`, `FinancePhase2ManagementHubStrip`) auf **Central Steering**, **Trend & Comparison**, **Expected Cash**, **Management Layer Phase 2**, **RvL Phase 2**, **Cash Phase 2**; **Trend-URLs** von Central-Query korrekt über `centralSteeringQueryToFinanceSteeringQuery` (u. a. Management Layer / Expected Cash zuvor inkonsistent); **Fenster-Zusammenfassung** + **Fußnote** (kein Treasury, kein Ist-Blending). |
| **Finance ↔ Projects Boundary (FPBW2)** | **Umgesetzt:** **projektbezogener Deep-Link** zur Finance-Rechnungsliste (`?projectId=`), **tenant-geprüft**; **Banner / Clear-Filter** in `FinanceInvoicesClient`; **Boundary-Karte** mit zwei CTAs (gefiltert / alle). **Keine** Ausführung in Projects, **kein** Schema. |
| **Snapshot Bundle** | **Bereits stark vernetzt:** eigene `hrefs`-Struktur zu Central, Trend (über Steering-Serialisierung), Expected Cash, Management Layer, Phase-2-Routen, Open Items, Payments — **funktional** vergleichbar mit FMP2A1-Hub, **ohne** die neue Hub-Komponente (Duplikat-Pattern möglich, aber kein Funktionsloch). |
| **Actual-Families-Comparison / BvA** | **Anderer Query-Vertrag** (Kalendermonat, `legalEntityId`, optional `projectId`, Szenario) — **nicht** trivial mit `CentralSteeringQuery`-Hub zu verheiraten; semantische Vorsicht bleibt angebracht. |
| **Projects Commercials / Read-Model** | `loadProjectFinanceReadModel` liefert u. a. **`approval_pending_count`** und Freigabe-Spalten (FPIBF1) — **Grundlage** für weitere **reine Review-/Navigations**-Vertiefung ohne neue Kanon-Quelle. |
| **FRAA2-Dauerbaustellen** | **Dunning-/Legacy-Mapping** (ux_polish / deferred semantics), **Treasury**, **vollständige Collections**, **Outflow außerhalb Vendor-Run-Welt** — weiterhin **nicht** als nächster kompakter Default-Block ohne enges JSON. |

**Hebelverschiebung:** FPRI4 hatte nach FARW3 **Management/Phase-2-Lesevertiefung** vor Boundary empfohlen — das ist mit **FMP2A1** in **einer** starken Lieferung adressiert. **FPBW2** liefert den nächsten **sichtbaren** Boundary-Handoff. Damit ist das **Gleichgewicht** zwischen „Management-Kohärenz“ und „Finance↔Projects“ **neu** zu bewerten.

---

## 2. Vergleich: plausible nächste Major-Richtungen (JSON-Pflicht)

### Richtung A — Weitere **Management / Phase-2 / Leseflächen**-Vertiefung (FMP2B o. ä.)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel:** Große **Navigation/Kohärenz-Sprünge** wie vor FMP2A1 sind **verbraucht**; verbleibend sind **inkrementelle** Lesewins (z. B. **eine** zusätzliche kanonische KPI-Zeile aus bestehenden Loadern, Copy/Callouts, oder **technische** Vereinheitlichung z. B. Snapshot-Bundle ↔ Hub-Komponente). |
| **architectural_readiness** | **Hoch** für Seiten mit **CentralSteeringQuery**; **mittel** für Monats-/BvA-Flächen (fremder Anker). |
| **semantic_risk** | **Mittel:** Risiko steigt, wenn **verschiedene Zeitanker** (Monat vs. asOf/Fenster) **scheinbar** gleich benannt werden. |
| **dependency_on_new_foundations** | **Niedrig** bei reinen UI-/Text-/Filter-Ergänzungen auf bestehenden Read-Modellen. |
| **user_visible_value** | **Mittel bis hoch** je nach gewählter Teillfläche (Executive vs. Spezialist). |
| **fit_with_current_roadmap_state** | Passt zu FRAA2-Lesereife, aber **nicht** automatisch „noch einmal derselbe“ Hub-Schritt. |

### Richtung B — **Nicht-Management:** weiterer **begrenzter Finance ↔ Projects Boundary/Review**-Schritt (FPBW3)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel bis hoch** für **Projektsteuerung:** FPBW2 hat **Liste** angebunden; **offen** bleibt u. a. **fokussierte Sicht „Freigabe ausstehend“** (KPI existiert: `approval_pending_count`) mit **klaren** Links in die **Finance-Ausführungs**-Oberfläche — weiterhin **ohne** Projekte als zweite Buchhaltung. |
| **architectural_readiness** | **Mittel bis hoch:** Daten und KPIs **vorhanden**; ggf. **fehlende URL-Filter** (z. B. Status `draft` auf Rechnungsliste) wären **kleine**, klar abgrenzbare Erweiterungen — nur mit **eigenem** JSON. |
| **semantic_risk** | **Mittel** bei **read-only + expliziter** Grenz-Copy; **hoch**, sobald **Gates**, **Rollen-Redesign** oder **scheinbare** Ausführung in Projects einziehen. |
| **dependency_on_new_foundations** | **Niedrig** für reine Sichtbarkeit/Navigation. |
| **user_visible_value** | **Hoch** für PM/PL mit Freigabe-Verantwortung **neben** Finance. |
| **fit_with_current_roadmap_state** | Entspricht FRAA2 **cross_module_boundary_gap** weiterzuführen — **ohne** Workflow-Motor. |

### Richtung C — Dritte Richtung (kurz)

- **Weitere AR-/Open-Items-Welle (FARW4):** nach FPRI4/FARW3 **nur** mit **separatem**, engem Scope sinnvoll; **schnell** an **Collections-/Mahn-Semantik** grenzend — **nicht** als Default-Major ohne Produktentscheid.  
- **Dunning-Mapping / einheitliche Mahn-UX:** weiterhin **hochriskant** (FRAA2).  
- **Treasury / Netto-Cash-Wahrheit:** weiterhin **out of scope** für kompakte nächste Major-Empfehlung.

---

## 3. Antworten auf die FPRI5-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nächster Höchstwert: Management/Phase-2, Boundary, oder anders? | **Wechsel** zur **nicht-Management-Alternative** **Boundary/Review (FPBW3)** hat **jetzt** ein **besseres** Verhältnis aus **sichtbarem Mehrwert für eine zweite Nutzergruppe (Projekt)** und **geringer Duplikation** zur **gerade** gelieferten Management-Hub-Lieferung — **sofern** der Scope **read-only + Navigation** bleibt. |
| Welche Lücken sind durch FMP2A1 / FPBW2 **niedriger** priorisiert? | **Phase-2-Navigationsfragmentierung** zwischen den sechs Kernseiten; **Trend-Link-Bug** aus Central-Kontext; **generischer** Projects→Finance-Rechnungslink **ohne** Projektkontext. |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major)? | **FMP2A1-Kern** (Hub + Trend-Mapping + Fensterzeile) — **nicht** sofort **denselben** Block-Typ wiederholen, außer mit **neuem**, **kleinem** Zielbild; **FPBW2-Kern** für **diesen einen** Handoff. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **Finance ↔ Projects — nächster begrenzter Boundary/Review-Block (FPBW3)** mit Fokus auf **Freigabe ausstehend / Review-Transparenz** und **gezielte Finance-Navigation** (read-only, keine Ausführungsverlagerung).  
2. **Management / Phase-2 — weiterer kontrollierter Leseschritt (FMP2B)** (z. B. **eine** Fläche + **eine** kanonische Ergänzung oder **technische** Konsolidierung mit vorhandenem Hub — **ohne** Monats-/Steering-Anker zu vermischen).  
3. (Nachrangig) **Enge AR-/Reporting-Iteration** nur mit **explizitem** Scope ohne Mahn-Semantik.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen:** **FPBW3 (begrenzter Boundary/Review-Follow-up)** — **FMP2A1** hat den **Management-Querschnitt** für diesen Zyklus **substanziell** verbessert; **FPBW2** hat erst **einen** Handoff geliefert — **logisch nächster** Schritt ist **vertiefte Review-Sichtbarkeit** (z. B. **Prominenz** für `approval_pending_count`, **zielgerichtete** Links in Finance), **ohne** neue Workflow-Engine und **ohne** Projekte als Ausführungssystem — **architektonisch** anschlussfähig an **vorhandene** KPIs/Tabellen.

### Warum die zweitbeste Richtung nicht zuerst kommt

**FMP2B (weitere Management-Vertiefung)** ist **zweitbeste Option:** **Weiterhin** hohe **Lesereife** und **gute Readiness**, aber **geringerer Grenznutzen** **unmittelbar** nach FMP2A1, solange nicht **ein neues, kleines** Ziel (z. B. **eine** konkrete KPI-Zeile oder **eine** klar abgegrenzte Zusatzfläche) definiert wird — sonst Gefahr von **Hub-Duplikation** (z. B. Snapshot-Bundle) ohne neues Nutzerproblem.

### Bereiche, die vorerst zurückstehen können

- **Große** weitere **Phase-2-Hub**-Expansion „aus Momentum“.  
- **FARW4** ohne **neues** schmales JSON / ohne Produktentscheid zu Collections.  
- **Dunning-Mapping** und **Treasury** als nächster Major.

### Empfohlener nächster Major Block und Sekundäroption

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlen** | **FPBW3 — Finance ↔ Projects: nächster begrenzter Boundary/Review-Schritt** (z. B. **Freigabe-ausstehend**-Sichtbarkeit + **präzise** Finance-Navigation; nur read-only/transparenz, **keine** Delegations-/Motor-Erweiterung ohne eigenes Fundament). |
| **Sekundär** | **FMP2B — Management/Phase-2: weiterer kontrollierter Leseschritt** (eine klar benannte Teillfläche + kanonische Daten nur aus bestehenden Loadern; **kein** Ist-Blending, **kein** Netto-Cash-Hub). |

---

## 5. Verifikation (FPRI5-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen — **inkl.** **Management/Phase-2** und **nicht-Management (Boundary)**.  
- **Eine** klare Empfehlung und **eine** Backup-Option dokumentiert.  
- **Keine** Codeänderungen in diesem Audit-Block → **kein** Lint/Build-Pflichtlauf.

---

## 6. Follow-up

Nächster Schritt: **Implementierungs-JSON** für den **empfohlenen** Block (**FPBW3**) erstellen; alternativ Product wählt **bewusst FMP2B**, falls Executive-/Phase-2-Querschnitt **explizit** Vorrang hat.
