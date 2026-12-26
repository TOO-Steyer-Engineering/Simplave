# FPRI4 — Finance: Kurz-Repriorisierung nach FARW3

**Audit-ID:** FPRI4  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung).  
**Bezug:** FRAA2, FPRI3, FARW3, FMAT1, FPAV1/FPCF1/FPAU1, FCMB1, FPIBF1, PCFS1; Repo-Realität (Open Items FARW3, Central Steering/FMAT1, Trend-Hub, BvA/Actual-Families, Receivables reporting, Phase-2-Seiten, VTG).

---

## 1. Aktueller Stand nach FARW3 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **Open Items / AR (FARW1–3)** | **FARW3** ergänzt **gefilterte** Aging-Slices + **Kundenkonzentration** (pro Währung) auf derselben `OpenItemRow`-Basis wie Tabelle/Export; **Receivables reporting** mit FARW3-Kohärenz-Callout. Operative Debitoren-Sicht ist **deutlich** über Sort/Summary/Quicklinks hinaus — **ohne** Collections-Engine. |
| **Management / Trend (FMAT1)** | Cash-In-**Fenstersumme**, bidirektionale Links Executive ↔ Trend-Hub; Outflow-Fenster unverändert kanonisch begrenzt. |
| **BvA / Actual-Families (FPAV1 + FPCF1/FPAU1)** | Projektbezogene AP-/FEPR-Ist für allokierte Zeilen **aktiv**; getrennte Ist-Familien **unverändert**. |
| **Finance ↔ Projects (FPIBF1)** | Freigabe-/Review-**Sichtbarkeit** und Links **produktisiert**; **keine** zweite Ausführungswahrheit in Projects. |
| **FRAA2-Restlücken (aktualisiert)** | **BvA-Projekt+AP/FEPR-Kanon-Lücke** (historisch in FRAA2-Tabelle) durch FPAV1 für den Allokationspfad **überholt**. **Dunning-Mapping / uneinheitliche UX** weiter **offen** und **hochriskant** für einen „Quick Win“. **Trend-Vollständigkeit außerhalb Vendor-Run** weiter **deferred**. |

**Hebelverschiebung:** **FPRI3** hatte **FARW3** als **nächsten Major** empfohlen — dieser Schritt ist **umgesetzt**. Der **nächste** Schritt auf **derselben AR-Achse** (z. B. „FARW4“) käme **schnell** an **Collections-/Dunning-Mapping-Risiko** — nur mit **eigenem, engem** JSON sinnvoll, **nicht** automatisch als nächster Default.

---

## 2. Vergleich: plausible nächste Major-Richtungen (Pflicht laut JSON)

### Richtung A — Weitere **Management / Analytics / Phase-2**-Vertiefung (kanonisch begrenzt)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch** für **Führung und Querschnitt**: **Receivables vs. Liabilities Phase 2**, **Cash-In vs. Cash-Out Phase 2**, **Management Layer Phase 2**, **Expected Cash Flows** teilen mit Central Steering **Lesefenster** — **FMAT1** hat nur **einen** Teilstrang (Trend/Steering) angehoben; **inhaltliche Kohärenz** (Labels, „kein Netto“, gleiche Query-Verträge wo möglich) kann **ohne** neue Ist-Familie vertieft werden. |
| **architectural_readiness** | **Mittel bis hoch:** Seiten und Loader existieren; Erweiterungen müssen **Zeitanker** und **kein Blending** einhalten (FCMB1/FBAX2-Logik). |
| **semantic_risk** | **Mittel:** Steigt bei „einer Management-Zahl für alles“; bei **kleinen, beschrifteten** KPI-/Link-/Fenster-Erweiterungen **beherrschbar**. |
| **dependency_on_new_foundations** | **Niedrig bis mittel** für UI/Kohärenz. |
| **user_visible_value** | **Hoch** für Executive-/Finance-Controller-Rollen. |
| **fit_with_current_roadmap_state** | **FRAA2 #1** (Trend/Management) und **reporting_gap** („kein Netto-Hub“ **bewusst**) — nächster Schritt = **kontrollierte** Lesetiefe, **nicht** Netto-Cockpit. |

### Richtung B — **Boundary / Workflow** (Finance ↔ Projects oder Mahn-Prozess) — **Nicht-Management-Alternative**

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Hoch langfristig** für **Prozessreife**; **mittel kurzfristig** pro Iteration, weil **FPIBF1** den **sichtbaren** Freigabe-/Review-Pfad **bereits** verbessert hat. |
| **architectural_readiness** | **Niedrig bis mittel** für **tiefe** Workflow-Schritte (Delegation, Mehrstufigkeit, Gates). |
| **semantic_risk** | **Hoch** bei breiter Workflow-Erweiterung (versteckte Ausführungswahrheit, Schein-Berechtigungen). **Sehr hoch** bei **Dunning-Mapping** ohne klare FDRCF-Semantik (FRAA2 **ux_polish_gap** / deferred). |
| **dependency_on_new_foundations** | **Hoch**, sobald Prozess-Engine oder **eine** Mahn-Wahrheit über Brücken hinweg angestrebt wird. |
| **user_visible_value** | **Hoch**, wenn Produkt **explizit** Boundary-Produkt will. |
| **fit_with_current_roadmap_state** | Sinnvoll nur mit **eigenem** engen Scope — **nicht** als Default nach FARW3. |

### Richtung C — Dritte Richtung (kurz)

**Weitere reine AR-Iteration (FARW4)** ohne Collections: möglich (z. B. Export-Preamble, gespeicherte Ansichten-Erweiterung), aber **geringerer strategischer Sprung** als Management-Kohärenz nach **FARW1–3**.  
**Treasury / Reconciliation:** weiterhin **nicht** als nächster kompakter Major-Block.

---

## 3. Antworten auf die FPRI4-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nächster Höchstwert: **Management/Analytics**, **Boundary/Workflow**, oder **anders**? | **Management/Analytics/Phase-2 (kanonisch begrenzt)** hat **jetzt** das **bessere** Verhältnis aus **Hebel**, **Readiness** und **Risiko**, weil **FARW3** die **primäre AR-Welle** aus FPRI3 **abgeschlossen** hat und **FMAT1** nur **einen** Teil des Management-Ökosystems adressiert hat. |
| Welche Lücken sind durch FARW3, FMAT1, FPAV1/FPCF1/FPAU1 **niedriger** priorisiert? | **Gefilterte Aging-/Kunden-Sicht** auf Open Items; **teilweise** Reporting-Kohärenz Open Items ↔ Reporting; **BvA-Projekt+AP/FEPR** (FPAV1); **Steering↔Trend-Nav** (FMAT1). |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major)? | **FARW3-Kern** (für nächsten Major ohne neuen AR-Fokus); **FPAV1-Kern**; **FMAT1-Kern**; **FPIBF1-Umfang** für den dokumentierten Review-Pfad — jeweils: nicht sofort **denselben** Block-Typ wiederholen. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **Management / Analytics / Phase-2 — kontrollierte Lesevertiefung** (Kohärenz, KPI-/Fenster-Ergänzungen, konsistente Query-/Copy-Verknüpfung zu Central Steering & Trend — **kein** Treasury, **kein** Ist-Blending).  
2. **Boundary / Workflow** (Finance↔Projects **tiefer** oder Mahn-/Dunning-Mapping) — **nur** mit **explizitem** schmalen JSON; **höheres** semantisches Risiko.  
3. (Nachrangig) **kleine AR-FARW4**-Features oder **Treasury** — strategisch meist schwächer als (1) als **nächster** Major.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen:** **Management / Analytics / Phase-2 — kontrollierte Vertiefung** — **größter** verbleibender **lesender** Hebel über **mehrere** bereits sichtbare Finance-Oberflächen hinweg, während **FARW3** die **Debitoren-Arbeitsliste** für diesen Zyklus **substanziell** verbessert hat; **architektonisch** überwiegend **UI/Loader-Kohärenz** auf **bestehenden** Kanons.

### Warum die zweitbeste Richtung nicht zuerst kommt

**Boundary/Workflow** ist **zweitbeste Option**: **hoher** langfristiger Wert, aber **FPIBF1** hat **Kurzfrist-Hebel** für Freigabe-Transparenz **bereits** geliefert; **tiefe** Workflow- oder **Dunning-Mapping**-Blöcke tragen **semantisches** und **Architektur-Risiko**, das **nicht** „aus Momentum“ nach FARW3 priorisiert werden sollte.

### Bereiche, die vorerst zurückstehen können

- **Unmittelbare** große **AR-Welle 4** ohne neue klare Scope-Definition (sonst Konkurrenz zu Management-Hebel).  
- **Erneuter** reiner **BvA-Projekt+AP/FEPR**-Major (Kern mit FPAV1 gesetzt).  
- **Treasury** und **vollständige** Collections-Engine.

### Empfohlener nächster Major Block und Sekundäroption

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlen** | **Management / Analytics / Phase-2 — kontrollierte Lesevertiefung** (z. B. konsistente Fenster-/Label-Kohärenz zwischen **Central Steering**, **Trend & comparison**, **RvL / Cash Phase 2 / Management Layer / Expected Cash** — strikt **lesend**, **kein** Netto-Cash-Wahrheit-Hub, **kein** Ist-Blending). |
| **Sekundär** | **Finance ↔ Projects Boundary / Workflow — nächster begrenzter Schritt** (nur mit **eigenem** Implementierungs-JSON: klar abgegrenzte Lesefläche oder ein einzelner Prozessschritt — **keine** verschleierte Ausführungsverlagerung). |

---

## 5. Definition of Done (FPRI4-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- Mindestens **zwei** Richtungen verglichen — **inkl.** **weiterer Management/Analytics** und **mindestens einer** **nicht-Management-Alternative** (hier: **Boundary/Workflow**).  
- **Eine** klare Empfehlung und **eine** Backup-Option dokumentiert.  
- **Keine** Codeänderungen — **kein** verpflichtendes `npm run lint` / `npm run build` für FPRI4.

---

## 6. Follow-up (laut FPRI4-JSON)

Implementierungs-JSON für den **empfohlenen** Major Block (**Management/Analytics/Phase-2, kanonisch begrenzt**) erstellen; bei expliziter Produktpriorität **Grenzprozesse** die **sekundäre** Option wählen.

## References

- `docs/finance/FPRI3_FINANCE_SHORT_REPRIORITIZATION_AUDIT_AFTER_FMAT1.md`
- `docs/finance/FARW3_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_WAVE_3.md`
- `docs/finance/FMAT1_FINANCE_MANAGEMENT_ANALYTICS_TREND_CONTROLLED_DEEPENING.md`
- `docs/finance/FRAA2_FINANCE_COMPACT_MATURITY_AND_REMAINING_GAPS_REAUDIT.md`
