# FPRI1 — Finance: Kurz-Repriorisierung nach FPIBF1

**Audit-ID:** FPRI1  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung).  
**Bezug:** FRAA2, FROAD1, FPIBF1 und aktueller Repo-Stand (Finance VTG, BvA/Ist-Familien, Open Items, Trend/Outflow, Projects-Commercials).

---

## 1. Aktueller Stand nach FPIBF1 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **Finance ↔ Projects (Rechnung / Freigabe)** | FPIBF1 hat Sichtbarkeit, Navigation und Transparenz zur bestehenden kanonischen Freigabe (`finance_invoice_project_approvals`) **produktisiert**, ohne neue Ausführungswahrheit in Projects und ohne neue Server-Gates. Die „cross_module_boundary_gap“ aus FRAA2 ist für den **Freigabe-/Review-Pfad** sichtbar **entschärft**, nicht eliminiert (kein Workflow-Produkt). |
| **BvA / FCMB1 / getrennte Ist-Modi** | Weiterhin **visibility_mature**, bewusst ohne Blending; FBVC1/FBCP1/FBEP1/FCMB1 sind etabliert. FRAA2 nennt u. a. **kanonische Quellen-Lücken** (z. B. Projektfilter für AP/FEPR in BvA) als offen. |
| **Open Items / AR (FARW1)** | **operationally_usable**; Collections/Mahn als End-to-End-Produkt weiter **workflow_gap**. |
| **Trend / Outflow (FTOG1 + FROAD1 A)** | Scope und kanonische Outflow-Serie sind **sichtbar und begrenzt vertieft**; Vollständigkeit außerhalb Vendor-Run-Welt bleibt **deferred_semantics**. |
| **Steering / Management Layer / Phase-2** | Breite **read-only**-/Navigationsflächen; kein neuer „Netto-Cash-Wahrheit“-Hub (bewusst). |

**Blocks, die das Hebelbild zuletzt sichtbar verschoben haben:** FROAD1 (Trend-Fenster, AR-Schnellzugriffe, Review-Links), FPIBF1 (Boundary-UI/Navigation zur Freigabe).

---

## 2. Vergleich: zwei Hauptrichtungen für den nächsten Major Block

### Richtung A — Strategische Finance-/Management-Vertiefung (Vergleich, BvA, Management-Oberflächen)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | Hoch für **Controlling** und **Ist-/Plan-Kohärenz**, wenn ein klar abgegrenztes Ziel (z. B. projektbezogene AP/FEPR-Sicht in BvA) den FRAA2-**canonical_source_gap** schließt. |
| **architectural_readiness** | Mittel bis hoch: bestehende Modi und FCMB1 vermeiden Blending; Erweiterungen müssen **modus- und quellenrein** bleiben. |
| **semantic_risk** | Mittel: falsche Vermischung von Ist-Familien oder Ankern wäre schädlich — nur mit **Alignment** wie bei FBAX2/FCMB1. |
| **dependency_on_new_foundations** | Mittel: oft keine neue „Familie“, aber klare Regeln für Filter/Dimensionen. |
| **user_visible_value** | Hoch für Finance-Power-User und Projekt-Bezug in Auswertungen. |
| **fit_with_current_roadmap_state** | Passt zu FRAA2 „zielgerichtete BvA-Vertiefung“; FPIBF1 hat **diesen** Hebel nicht verbraucht. |

### Richtung B — Weitere Boundary-/Workflow-Produktisierung (Finance ↔ Projects, Freigaben, Rollen)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | Nach FPIBF1 **geringer als zuvor** für den **nächsten** Schritt: Kern-Transparenz und Navigation sind adressiert. Tiefer = Mehrstufigkeit, Delegation, Eskalation. |
| **architectural_readiness** | Niedrig bis mittel für „große“ Workflow-Schritte: FPIBF1 listet bewusst **kein** Vertreter-/Engine-Redesign. |
| **semantic_risk** | Hoch bei breiter Workflow-Erweiterung (versteckte Ausführungsverlagerung, Schein-Berechtigungen). |
| **dependency_on_new_foundations** | Hoch, sobald Delegation oder mehrstufige Prozesse angepackt werden. |
| **user_visible_value** | Hoch **langfristig**, aber der **kostenlose** UX-Gewinn pro Iteration ist nach FPIBF1 geringer als beim ersten Follow-Through. |
| **fit_with_current_roadmap_state** | Passt zur FRAA2-Gap „cross_module_boundary“, aber **Momentum allein** rechtfertigt nicht die nächste Major-Iteration. |

### Dritte Richtung (Kurz)

**Treasury / Reconciliation / einheitliche Dunning-Mapping-Wahrheit:** laut FRAA2/FROAD1 **bewusst zurückgestellt** (semantic risk, Major Block). **Nicht** dringlicher als A oder B für einen **kurzen, sauberen** nächsten Schritt — außer strategisch anders priorisiert.

---

## 3. Bewertung gegen die FPRI1-Fragen

| Frage | Antwort |
|-------|---------|
| Höherer nächster Schritt: **Management/Vergleich** vs. **Boundary/Workflow**? | **Management/Vergleich** (speziell **operative AR-/Open-Items-Fläche** oder **gezielte BvA-Kanon-Erweiterung**) hat **aktuell** das bessere Verhältnis aus Hebel, kanonischer Basis und überschaubarer Scope — **nach** FPIBF1, weil Boundary-Transparenz für Freigaben einen Sprung gemacht hat. |
| Welche offenen Lücken haben höchsten Hebel vs. Risiko? | **AR/Open Items über FARW1 hinaus** (ohne Collections-Engine): kanonische Daten, sichtbare Brückenlimits. Alternativ **kanonische BvA-Projekt-/Dimensions-Lücken** für AP/FEPR: hoher Controlling-Hebel, aber strengere Alignments. |
| Welche Substreams sind stark genug zum Pausieren? | **Steering/Trend/Outflow** (für einen **Major**-Schritt, nicht für kleine Korrekturen), **FCMB1/BvA-Grundmodus** als Lesepfad, **FPIBF1-Boundary** für den dokumentierten Umfang. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **Operative AR / Open-Items nächste Stufe** (Aufsetzen auf FARW1, kanonische Open-Items-Wahrheit, begrenzte operative Oberfläche — **ohne** vollständige Collections-Engine).  
2. **Gezielte BvA-/Ist-Familien-Vertiefung** mit **Alignment** (z. B. projektbezogene Kanonik für AP/FEPR dort, wo FRAA2 `canonical_source_gap` nennt).  
3. (Nachrangig für **Major** als nächstes) **tiefe** Boundary-/Workflow-Erweiterung über FPIBF1 hinaus.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen als nächster Major Block:** **Operative AR / Open-Items (FARW-Follow-through)** — **höchster** Nutzen für tägliche Einzug/Debitoren-Arbeit bei **niedrigem** semantischen Risiko im Vergleich zu Treasury oder großer Workflow-Engine; **architektonisch** auf vorhandener Worklist-/Loader-Basis; **user_visible_value** klar; **passt** zu FRAA2-Rang 2 (AR-Schicht) und wird durch FPIBF1 **nicht** obsolet.

### Warum die zweitbeste Richtung nicht zuerst kommt

**Gezielte BvA-/Vergleichs-Vertiefung (AP/FEPR/Projekt)** ist **zweitbeste Option**: hoher strategischer Wert, aber **höhere** Abhängigkeit von exakter **kanonischer** Abgrenzung pro Modus — lohnt sich als nächster Block, wenn Controlling/Projekt-Reporting **explizit** Priorität hat oder AR bereits weiter iteriert wurde.

### Bereiche, die vorerst zurückstehen können

- **Große** Finance↔Projects-Workflow-Engine / universelle Delegation (FPIBF1 und FRAA2: explizit begrenzt).  
- **Treasury/Reconciliation** als Major Block.  
- **Trend/Outflow-Datenexpansion** außerhalb der vereinbarten kanonischen Welt (deferred semantics).  
- **Echte** Collections-Engine (Produkt) — weiter out of scope für „nächster sauberer Schritt“.

---

## 5. Empfehlung (Definition of Done für FPRI1)

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlener nächster Major Block** | **Operative AR / Open-Items — FARW-Follow-through** (messbare nächste Stufe auf FARW1: z. B. priorisierte operative Oberflächen, Sammlungs-Kontext, Export/Filter — strikt kanonisch, ohne Schein-Engine). |
| **Sekundäre Option** | **BvA / Ist-Familien — gezielte kanonische Vertiefung** (z. B. projektbezogene AP/FEPR-Sicht dort, wo Quellen und Modi bereits getrennt sind — mit eigenem Implementierungs-JSON und Alignment-Checks). |

---

## 6. Follow-up (laut FPRI1-JSON)

Nächster Schritt: **Implementierungs-JSON für den empfohlenen Major Block** (FARW-Follow-through) erstellen; die sekundäre Option bei geänderter Produktpriorität nutzen.

---

## 7. Verifikation (Audit-only)

- **Keine** Code-Änderungen in FPRI1 — **kein** `npm run lint` / `npm run build` erforderlich.  
- Manuelle Prüfung: mindestens **zwei** Richtungen verglichen (§2); **eine** klare Empfehlung und **eine** Backup-Option (§5); Empfehlung basiert auf **Hebel und Kanonik**, nicht auf „nächster Block war Boundary“.

*Erstellt als FPRI1 Kurz-Audit nach FPIBF1.*
