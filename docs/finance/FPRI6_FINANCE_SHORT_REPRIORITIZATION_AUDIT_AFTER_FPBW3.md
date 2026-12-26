# FPRI6 — Finance: Kurz-Repriorisierung nach FPBW3

**Audit-ID:** FPRI6  
**Modus:** Entscheidungsorientierte Kurzprüfung (keine Implementierung in diesem Block).  
**Bezug:** FRAA2, FPRI5, **FPBW3**, FMP2A1, FARW3, FMAT1, FCMB1, FPAV1/FPCF1/FPAU1, PCFS1, FROAD1; Repo-Realität per Stichprobe (`finance/**`, `projects/**`, `lib/finance/**`).

---

## 1. Aktueller Stand nach FPBW3 (Repo-Realität, knapp)

| Bereich | Kurz |
|---------|------|
| **FPBW3 (Boundary / Review)** | **Umgesetzt:** `approvalPending=1` + gültiges `projectId` → serverseitige Pending-IDs aus `finance_invoice_project_approvals`; gefilterte Rechnungsliste + Banner/Leerzustände in `FinanceInvoicesClient`; Commercials mit Banner, KPI-Hervorhebung, Boundary-Karte + Deep-Link (`buildFinanceInvoicesPendingApprovalListHref`). **Read-only** in Projects; Ausführung in Finance (siehe `docs/finance/FPBW3_FINANCE_PROJECTS_BOUNDARY_REVIEW_VISIBILITY_PENDING_APPROVAL_FOLLOW_THROUGH.md`). |
| **Management / Phase-2 (FMP2A1)** | **Unverändert stark:** `FinancePhase2ManagementHubStrip` + `buildPhase2ManagementHubHrefs` auf Central Steering, Trend & Comparison, Expected Cash, Management Layer Phase 2, RvL Phase 2, Cash Phase 2 (Imports/Routes per `grep` verifiziert). |
| **Snapshot Bundle** | **Eigene Link-Matrix** (`snapshot-bundle/page.tsx` + Loader-Query); **kein** Einsatz von `FinancePhase2ManagementHubStrip` — **bestätigtes** Duplikat-/Drift-Risiko gegenüber dem FMP2A1-Hub (wie schon FPRI5). |
| **Actual-Families-Comparison / BvA** | Weiterhin **eigener** Query-Vertrag (Kalendermonat, Legal Entity, optional Projekt, Szenario) — **nicht** trivial mit `CentralSteeringQuery`-Hub zu vereinheitlichen; semantische Vorsicht unverändert. |
| **Open Items / AR (FARW3)** | Worklist + Aging/Exposure-Aggregate + Reporting-Coherence dokumentiert in FARW3; **kein** Collections-Produkt, **kein** Dunning-Mapping (FRAA2). |
| **FRAA2-Dauerbaustellen** | Treasury, vollständige Collections, Outflow außerhalb Vendor-Run-Welt, Dunning-Brücke — weiterhin **nicht** als nächster kompakter Default-Major ohne enges JSON. |

**Hebelverschiebung:** FPRI5 hatte **FPBW3** als **Top-1** empfohlen — dieser Block ist **geliefert**. Die **nächste** Wahl steht zwischen **(A)** erneuter **Management-/Leseflächen-Vertiefung** (FMP2B-Stil) und **(B)** einer **nicht-Management-Alternative** (z. B. enge AR-/Open-Items-Welle, kontrollierte Trend-Vertiefung, oder ein **neu** scharf begrenzter Boundary-Schritt — letzterer nur mit klarem Produktziel, da der „Pending-Freigabe“-Pfad nun abgedeckt ist).

---

## 2. Vergleich: plausible nächste Major-Richtungen (JSON-Pflicht)

### Richtung A — **Management / Phase-2** — kontrollierte Vertiefung (FMP2B)

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel bis hoch**, wenn das Ziel **konkret** ist (z. B. **eine** zusätzliche kanonische Zeile aus bestehenden Loadern auf **einer** Phase-2-Fläche **oder** **Konsolidierung** Snapshot-Bundle ↔ Hub-Hrefs/Strip — **weniger** „noch ein Hub“, mehr **Wartbarkeit + konsistente Navigation**). |
| **architectural_readiness** | **Hoch** für `CentralSteeringQuery`-Seiten; Snapshot-Bundle hat bereits **parallele** Serialisierung (`snapshotBundleQueryToFinanceSteeringQuery`, Trend-QS) — geeignet für **vorsichtige** Wiederverwendung **ohne** Anker-Mix. |
| **semantic_risk** | **Niedrig bis mittel**, solange **keine** Monats-/BvA-Anker mit Steering-Fenster **gleich benannt** werden; **mittel**, falls Trend-Zeilen ohne kanonische Definition erweitert werden. |
| **dependency_on_new_foundations** | **Niedrig** bei UI-Konsolidierung und bestehenden Loadern. |
| **user_visible_value** | **Mittel** (Kohärenz, weniger verwirrende Parallelpfade) bis **hoch**, falls eine **echte** Informationslücke auf einer Management-Seite geschlossen wird. |
| **fit_with_current_roadmap_state** | Passt zu FRAA2 **Steering/Trend/Phase-2 strong**; schließt an **FMP2A1** an, **ohne** denselben Block zu wiederholen, wenn das Ziel **neu benannt** ist. |

### Richtung B — **Nicht-Management:** enge **AR / Open-Items**-Iteration (FARW4-Stil) oder kontrollierte **Trend**-Ergänzung

| Achse | Einschätzung |
|-------|----------------|
| **business_leverage** | **Mittel bis hoch** für **operative** Nutzer (Forderungsmanagement), **mittel** für Trend-Ergänzungen, sofern **strikt kanonisch** und gut erklärt. |
| **architectural_readiness** | **Hoch** für Open Items (FARW1–3-Basis); **mittel** für Trend (Abhängigkeit von Run-Welt-Grenzen). |
| **semantic_risk** | **Mittel:** jede Annäherung an **Mahn-/Collections-Semantik** oder **Dunning-Mapping** erhöht Risiko — nur mit **explizitem** Ausschluss im JSON. |
| **dependency_on_new_foundations** | **Niedrig** bei Aggregationen/UX auf `OpenItemRow`; **mittel** bei neuen Serien/Quellen. |
| **user_visible_value** | **Hoch** für AR-Ops bei klarer, schmaler Lieferung. |
| **fit_with_current_roadmap_state** | FRAA2 nennt weiterhin **operative AR-Schicht** und **Trend/Outflow kontrolliert** — **ohne** Mega-Scope. |

### Richtung C — Dritte Richtung (kurz)

- **Weiterer Finance↔Projects-Boundary-Block (FPBW4):** nach FPBW3 nur sinnvoll mit **neuem**, engem Produktziel (FPBW3 hat **Pending-Freigabe** abgedeckt; FPBW3-Doku **bewusst zurückgestellt:** Workflows, Collections, Mahn). **Sonst** Gefahr von **Randnutzen** oder **semantischer Kriechbewegung**.  
- **BvA/Projekt-Ist-Tiefe / kanonische Lücken (FRAA2 canonical_source_gap):** **hoher** Erklärungs- und Abstimmungsbedarf — eher **eigenes** JSON als „Default-Major“.  
- **Treasury / Dunning / Collections:** weiterhin **nicht** als nächster kompakter Block.

---

## 3. Antworten auf die FPRI6-Primärfragen

| Frage | Antwort |
|-------|---------|
| Nach FPBW3: höchster Wert = Management/Phase-2, Boundary/Workflow oder andere Richtung? | **Management/Phase-2 (FMP2B)** hat **jetzt** das **bessere** Verhältnis aus **architektonischer Bereitschaft**, **geringer semantischer Risiken** und **klarem, noch nicht abgeräumtem** Duplikat-Thema (Snapshot Bundle vs. Hub), **sofern** der Scope **ein** klares Zielbild hat. **Nicht-Management (FARW4-Stil)** bleibt **starke Sekundäroption** für operative Hebel. |
| Welche Lücken sind durch FARW3, FMAT1, FPAV1/FPCF1/FPAU1, FMP2A1, FPBW2, **FPBW3** **niedriger** priorisiert? | **Phase-2-Navigationsfragmentierung** (FMP2A1); **generischer** Projects→Finance-Rechnungslink (FPBW2); **Sichtbarkeit „Freigabe ausstehend“** + **präzise Finance-Liste** (FPBW3); **Open-Items-Aging/Exposure in der Ansicht** (FARW3). |
| Welche Substreams sind **stark genug zum Pausieren** (für einen Major)? | **FPBW3-Kern** (Pending-Review-Transparenz für diesen Use Case); **FMP2A1-Kern** (Hub auf den sechs Seiten) — **nicht** blind wiederholen, sondern **nächsten** Schritt **zielgenau** benennen. |
| Ein bester nächster Major Block? | Siehe §4. |

---

## 4. Pflicht-Zusammenfassung (mandatory summary points)

### Aktuelle Top-Kandidaten-Richtungen

1. **FMP2B — Management / Phase-2: kontrollierter nächster Leseschritt** mit **mindestens einem** klaren Ergebnis: z. B. **Hub-Kohärenz** Snapshot-Bundle ↔ `FinancePhase2ManagementHubStrip` / gemeinsame Href-Erzeugung **ohne** Query-Vermischung, **und/oder** **eine** zusätzliche kanonische Zeile auf **einer** Phase-2-Seite aus **bestehenden** Loadern.  
2. **FARW4 (oder gleichwertig benannt) — enge AR-/Open-Items-Iteration** ohne Collections-Engine, ohne Dunning-Wahrheits-Vereinheitlichung — nur mit **eigenem** schmalen JSON.  
3. (Nachrangig) **Kontrollierte Trend-/Outflow-Ergänzung** auf bestehender Run-Welt-Semantik — nicht als Ersatz für klare Management- oder AR-Ziele.

### Warum die empfohlene Richtung auf Platz 1 steht

**Empfohlen: FMP2B** — **FPBW3** hat den in FPRI5 **priorisierten** Boundary-Schritt **abgeschlossen**; unmittelbar **noch ein** Boundary-Major liefert **ohne neues Produktziel** eher **geringeren Grenznutzen** und **höheres** Scope-Kriech-Risiko. **FMP2B** adressiert dagegen **sichtbares** technisches und UX-**Drift**-Potential (**Snapshot Bundle** parallel zum **Phase-2-Hub**), mit **hoher Readiness** und **steuerbarem** semantischen Risiko, wenn Monats-/Steering-Anker **getrennt** bleiben.

### Warum die zweitbeste Richtung nicht zuerst kommt

**FARW4 / AR-Iteration** ist **zweitbeste Option:** **sehr** attraktiv für **operative** Hebel und weiterhin roadmap-konform, aber **semantisch** schneller an **Mahn/Collections**-Grenzen als eine **rein konsolidierende** Management-Lieferung — **ohne** dass im Repo ein **ebenso dringendes** operatives Loch sichtbar wäre, das FPBW3 nicht adressieren konnte (FPBW3 war **Review/Navigation**, nicht AR).

### Bereiche, die vorerst zurückstehen können

- **Großer** weiterer **Finance↔Projects-Boundary-Major** **ohne** neues, enges Zielbild (Pending-Pfad ist mit FPBW3 bedient).  
- **Blinder** zweiter **Hub-Ausbau** „aus Momentum“ ohne **ein** benanntes Ergebnis.  
- **Treasury**, **Dunning-Mapping**, **Collections-Engine** als nächster Major.

### Empfohlener nächster Major Block und Sekundäroption

| Rolle | Block (Benennung) |
|-------|-------------------|
| **Empfohlen** | **FMP2B — Management/Phase-2: kontrollierter Folgeschritt** (Snapshot-Bundle ↔ Phase-2-Hub-Kohärenz **und/oder** eine kanonische Les-Ergänzung auf einer Phase-2-Fläche; **kein** Ist-Blending, **kein** Treasury). |
| **Sekundär** | **FARW4 — enge AR-/Open-Items-Welle** (explizit ohne Collections-Motor und ohne Dunning-Wahrheit; eigenes JSON). |

---

## 5. Verifikation (FPRI6-JSON)

- Kompakte Repriorisierungs-Notiz liegt vor (dieses Dokument).  
- **Mindestens zwei** Richtungen verglichen: **Management/Phase-2 (A)** vs. **Nicht-Management AR/Open Items (B)**; **dritte Richtung (C)** kurz geprüft.  
- Abschluss mit **einer** klaren Empfehlung und **einer** Sekundäroption.  
- **Keine** Code-/Helper-Änderungen in diesem Audit — **kein** `npm run lint` / `npm run build` erforderlich (nur Doku).

---

## 6. Follow-up (nach JSON)

- Nächstes **Implementierungs-JSON** für den **empfohlenen** Major-Block (**FMP2B**) erstellen; Sekundäroption (**FARW4**) als Reserve bei Produkt-Priorität AR-Ops.
