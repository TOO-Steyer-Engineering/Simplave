# Finance — Follow-up / Workflow — Phase-0-Alignment

**Version:** 2026-03-28  
**JSON:** `finance_followup_workflow_phase0_alignment.json` v1.0.0  
**Modus:** Nur Alignment — **keine** Implementierung eines neuen Follow-up-/Task-Systems, **keine** Migrationen, **keine** neuen persistierten Entitäten in dieser Phase.

---

## 1. Zweck und Geltungsbereich

Dieses Dokument legt **vor** einer späteren Implementierung des großen Finance-Fachblocks **Follow-up / Wiedervorlage / Queue / Workflow** fest:

- welcher **Zuschnitt** für eine **erste** Implementierungsstufe **bevorzugt** wird und welche **alternativen Modelle** zunächst **nicht** verfolgt werden;
- dass die **kanonischen URL-/Filter-/Saved-View-Parameter** die **einzige** Filtersemantik für den Start bleiben;
- welche Themen für diese erste Stufe **ausdrücklich verboten** sind bzw. **bewusst später** gehören;
- welche **fachlichen Entscheidungen** für die spätere Umsetzung **noch offen** sind und **nicht** im Code geraten werden dürfen.

**Abgrenzung:** Keine KPI-/Trend-/Forecast-/Management-Gesamtwahrheit in diesen Block hineinziehen. Keine CRM-/Ticketing-/generische Aufgabenplattform aus diesem Alignment ableiten.

**Quellen (Ist-Stand):** `COLLECTIONS_PRIORITIZATION.md`, `OPEN_ITEMS_DEFINITION.md`, `BASIC_VS_PLUS_RECEIVABLES_DUNNING.md`, `AP_OPEN_ITEMS_DEFINITION.md`, `AP_DOMAIN_RULES.md`, `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md` (Kontext).

---

## 2. Scope-Entscheidungstabelle (Zuschnitte des Follow-up-/Workflow-Blocks)

| Modell | Beschreibung | Bewertung | Disposition |
|--------|----------------|-----------|-------------|
| **A. Receivables Workflow & Views** | Erste Stufe orientiert sich an **Open Items**, **Triage/Priorisierung**, **gespeicherten Ansichten** (kanonische Parameter), **Dunning-Handover** und der Basic-vs-Plus-Linie. | Passt zum **repo-nachweisbaren** Kern (Open-Items-Route, `receivables-saved-views`, `receivables-priority`, Dunning-Doku). | **Bevorzugt** für die **spätere erste** Implementierungsstufe dieses Blocks. |
| **B. URL-/Filter-first über Domänen** | Gleiches **Persistenz-/Parameter-Muster** könnte später z. B. für **AP** ergänzt werden (eigene kanonische GET-Parameter, eigene Services — siehe `ap-filter-presets`, AP-Worklist). | Sinnvoll als **Architekturrichtung**, aber **nicht** als Pflichtumfang der **ersten** Follow-up-Stufe; erfordert **gesonderte** Scope-Festlegung pro Domäne. | **Zurückgestellt** — erst nach klarer Produktpriorität und eigenem Alignment je Domäne. |
| **C. Echte Wiedervorlage-Entität** | Persistierte **Aufgabe**/**Reminder** mit Datum, ggf. **Owner**, **Team-Queue**, **Benachrichtigungen**. | **Nicht** durch dieses Phase-0-Alignment abgedeckt; würde **Schema**, **Zuständigkeit** und **Produktregeln** voraussetzen. | **Verworfen** für die **erste** Stufe dieses Blocks; **bewusst offen** als mögliche **spätere** Phase (siehe §6). |

**Festlegung:** Für die **spätere erste produktive Implementierungsstufe** des Finance-Follow-up-/Workflow-Blocks gilt **Modell A** als **primäre Zielrichtung**. Modelle **B** und **C** sind für diese erste Stufe **nicht** Bestandteil des Mindestumfangs.

---

## 3. Kanonischer Filter- und Saved-View-Vertrag

| Regel | Inhalt |
|--------|--------|
| **Einzige Semantik (Start)** | Die **erste** Stufe des Follow-up-Blocks **muss** auf den **bestehenden kanonischen** URL-Query-Parametern, der **gleichen** Logik wie `listOpenItems` / Export und — wo Plus gilt — den in `receivables-saved-views.ts` abgebildeten **gespeicherten** JSON-Parametern aufsetzen. **Keine** zweite, konkurrierende Filtersemantik. |
| **Open Items** | Definition und UI: `OPEN_ITEMS_DEFINITION.md` §10; gespeicherte Ansichten spiegeln dieselben Keys — siehe Kommentar in `receivables-saved-views.ts`. |
| **AP (Accounts Payable)** | Kanonische Listenparameter und Worklist: `AP_OPEN_ITEMS_DEFINITION.md` §7, `ap-filter-presets.ts`. AP ist **eigenständige** Domäne (`AP_DOMAIN_RULES.md` — kein gemeinsames Open-Items-Schema mit AR). |
| **Späteres Andocken** | Ein **paralleles** Muster „kanonische Parameter + gespeicherte Ansichten“ für **AP** oder andere Flächen ist **nur** zulässig, wenn **explizit** in einem **eigenen** Implementierungs-Scope beschrieben (keine stillschweigende Vereinheitlichung mit AR; keine gemeinsame „eine Queue für alles“ ohne Datenmodell). |

---

## 4. No-Go- und Later-Scope-Regeln (erste Stufe)

| Thema | Für die erste Follow-up-/Workflow-Implementierungsstufe | Bemerkung |
|--------|----------------------------------------------------------|-----------|
| **Wiedervorlage-Datum** (persistiert, „wieder ansteuern am …“) | **Ausgeschlossen** | Keine neue Entität in Phase 0/erster Stufe laut JSON-Hard-Rules. |
| **Owner / Assignment** (persistiert) | **Ausgeschlossen** | Gleiche Begründung. |
| **Team-Queues** (persistierte teamweite Arbeitswahrheit) | **Ausgeschlossen** | Nicht einführen ohne eigenes Konzept/Schema. |
| **Reminder / Notifications** (Produktivlogik) | **Ausgeschlossen** | Später nur mit eigenem Scope. |
| **Generische Aufgabenplattform** | **Ausgeschlossen** | Nicht Ziel dieses Blocks. |
| **CRM-/Ticketing-Semantik** | **Ausgeschlossen** | Explizit ausgeschlossen. |
| **KPI-/Trend-/Forecast-/Management-Logik** in diesen Block | **Ausgeschlossen** | Strikte Abgrenzung. |
| **Zweite Filtersemantik** neben kanonischen Parametern | **Ausgeschlossen** | Vertrag §3. |
| **URL-/Filter-first über Domänen (z. B. AP-Parity)** | **Nicht Teil der Mindestlieferung** der ersten Stufe | **Later** — siehe §2 Modell B. |
| **Echte Wiedervorlage-Entität** | **Nicht Teil der ersten Stufe** | **Later / gesondert** — siehe §2 Modell C und §6. |

---

## 5. Scope-Vertrag für die spätere erste Implementierungsstufe

**Diese erste Stufe darf (Minimalumfang, orientiert am Audit):**

- auf **Open Items**, **Saved Views** (kanonische Parameter), **Triage** / Priorisierungslogik (`COLLECTIONS_PRIORITIZATION.md`, `receivables-priority.ts`) und **Kohärenz** des **Dunning-Handovers** mit `BASIC_VS_PLUS_RECEIVABLES_DUNNING.md` / Mapping-Doku aufbauen;
- **Fokus-Ansichten** im Sinne von **Filter-/Listen-/UX-Fokus** auf **derselben** Datenbasis liefern — **ohne** neue persistierte Follow-up-Entität.

**Diese erste Stufe darf nicht:**

- eine neue **persistierte** Wiedervorlage-, Reminder-, Owner- oder Team-Queue-**Entität** einführen;
- eine **zweite** Filtersemantik einführen;
- KPI-/Trend-/Forecast-/Management-Inhalte in diesen Block **verlagern** oder **vermischen**.

---

## 6. Bewusst offene Entscheidungen (nicht im Code raten)

Die folgenden Punkte sind **fachlich oder produktseitig** zum Zeitpunkt dieses Alignments **nicht** abschließend im Repo festgelegt. Sie **müssen** vor einer Implementierung, die sie berührt, **explizit** entschieden oder in einem **kleineren Entscheidungs-JSON** dokumentiert werden:

1. **Zeitpunkt und Umfang** eines **AP-Parallels** zu gespeicherten Arbeitsansichten (Modell B) — ob und wann **nach** der ersten Receivables-Stufe.
2. **Ob und wann** eine **spätere Phase** eine **echte** Wiedervorlage-/Reminder-Schicht (Modell C) erhält — inkl. Datenschutz, Benachrichtigungen und Rollen.
3. **Feinheiten der UX** für „Workflow-Assistenz“ und „Fokus-Ansichten“, soweit sie über die **bereits** dokumentierte Basic/Plus-Linie hinausgehen.

---

## 7. Nächster Schritt nach Alignment

- Bei klarer Scope-Nutzung: **phasengetrenntes Implementierungs-Bundle** für den ersten Finance-Follow-up-/Workflow-Block erstellen.
- Wenn zentrale Produktfragen aus §6 offen bleiben: **kleineres Entscheidungs-JSON** nur für diese offenen Fragen, **bevor** das Implementierungs-Bundle startet.

---

## 8. Quellenverzeichnis (kanonisch für dieses Alignment)

| Dokument | Rolle |
|----------|--------|
| `COLLECTIONS_PRIORITIZATION.md` | Sortierung / Erweiterbarkeit Prioritätsbänder |
| `OPEN_ITEMS_DEFINITION.md` | Fachdefinition Open Items, UI-Hub |
| `BASIC_VS_PLUS_RECEIVABLES_DUNNING.md` | Basic vs. Plus, Dunning-Handover |
| `AP_OPEN_ITEMS_DEFINITION.md` | AP-Worklist, Parameter |
| `AP_DOMAIN_RULES.md` | AR/AP-Abgrenzung, Runs vs. Bestand |
| `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md` | Kontext Reifegrad KPI-Block (kein Mischen in Follow-up) |

---

## 9. Typ-/Code-Vertrag (vorbereitend)

Rein vorbereitende **Typen** ohne Laufzeitlogik: `src/lib/finance/finance-followup-workflow-scope-contract.ts`.

---

## 10. Phase-1-Bundle (Umsetzung)

Die erste produktive Implementierungsstufe (Open Items, Saved Views bei Finance Plus, Triage-/Fokus-Gruppierung, Reporting-/Dunning-Hinweise) ist in **`FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md`** dokumentiert.

**Phase 3 (optionale AP-Parity)** wurde im Bundle **nicht** umgesetzt: gesonderte Vorarbeit und Scope nötig — siehe dort §3.

---

## 11. Phase 3 (AP-Parity) — Zurückstellung

Eine repo-nahe **AP-Parity** zu gespeicherten Arbeitsansichten / Workflow gleicher Linie wie Receivables ist **nicht** ohne neues oder erweitertes Persistenz-/Produktkonzept für die AP-Worklist sauber; siehe **`AP_OPEN_ITEMS_DEFINITION.md`** und **`AP_DOMAIN_RULES.md`**. Nächster Schritt bei Bedarf: separates Alignment- oder Entscheidungs-JSON nur für AP.
