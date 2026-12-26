# Finance + Projects — Invoice Boundary, Approval and Tracking — Phase-0-Alignment (FPIBAT0)

**Version:** 1.0  
**JSON:** `finance_projects_invoice_boundary_approval_tracking_phase0_alignment` v1.0  
**Modus:** `alignment_only` — **kein** UI, **keine** neue Route, **keine** Migration, **kein** Approval-Flow, **kein** Implementierungs-JSON in diesem Schritt  
**Phase:** FPIBAT0  
**Repo:** Easy_ERP  

**Bezug:** [`FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md`](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md) (FPSL0), [`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0), [`FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md`](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) (FBAS0), [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)

**Optionaler Scope-Contract (IDs):** `src/lib/finance/finance-projects-invoice-boundary-approval-tracking-phase0-scope-contract.ts`

---

## 1. Meta und primäres Ziel

| Feld | Inhalt |
|------|--------|
| **Primärziel** | Vor jeder Implementierung festlegen, wie **Finance** und **Projects** bei projektbezogenen Rechnungen, **Freigaben**, **Tracking** und **Finanzsicht** zusammenarbeiten — **ohne** Finance-Kernlogik in Projects zu duplizieren. |
| **Bevorzugte Richtung** | Finance bleibt **Ursprung** für Rechnungen, Mahnungen und Zahlungen; Projects erhält **projektbezogene Sicht**, **Tracking**, **Cost-Forecast** und **Rechnungsfreigaben** durch Projektleiter/Vertreter als **Review-/Gate-Ebene** auf gemeinsamen Daten. |

---

## 2. Nutzer-Vorgaben (fix) — müssen gelten

| Vorgabe | Konsequenz im Zielbild |
|---------|-------------------------|
| Zahlungsabwicklung **nicht** in Projects | Zahlungsbuchung, -status und Bankprozesse ausschließlich **Finance** (kanonische Quellen wie `public.finance_payments` nach deren Implementierung). |
| Rechnungsstellung **fester Bestandteil von Finance** | Erzeugung, Änderung, Versand, Storno/Korrektur auf **Finance-Seite**; Projects **keine** zweite Rechnungswelt. |
| Mahnwesen **fester Bestandteil von Finance** | Mahnungen/Dunning bleiben in **Finance** (inkl. dokumentierter Legacy-/Bridge-Grenzen wie in FPSL0). |
| Projects: **projektbezogene Finanzübersicht** | Aggregierte/read-only oder review-orientierte **Sicht** auf projektbezogene Finance-Signale. |
| Projects: **Eingang, Ausgang, Soll, Ist, Plan** projektabhängig sichtbar | Darstellung und Transparenz in Projects; **Persistenz der Ursprungswerte** dort, wo Finance allein zuständig ist, nicht duplizieren — Verknüpfung über **Projekt-ID** und gemeinsame Achsen (z. B. Legal Entity, Zeitraum) gemäß FPBF0/FBAS0-Linie. |
| Projects: **Cost-Forecast** | Eigenes **Projekt-Kosten-/Forecast-Konzept** (siehe §8), getrennt von Finance-**Expected**/Treasury-Sicht. |
| **Rechnungsfreigaben** durch festgelegte **Projektleiter** und **Vertreter** | Fachliches Gate **vor** oder **an** definierter Finance-Statuslinie (siehe §5); technische Umsetzung erst **Phase 1**. |
| **Klare Trennung** Finance ↔ Projects | Keine Vermischung von Zahlungs-/Beleglogik in Projects-Modulen. |

---

## 3. Kontext und Problemstellung

### 3.1 Kurzfassung (aus FPSL0)

- Finance hat belastbare **Ursprungslogik** für **kanonische Ausgangsrechnungen** (`public.finance_invoices`), die **Projektachse** ist dort noch **nicht** geschlossen (kein persistiertes `project_id` auf der Rechnung im geprüften Stand; `createDraftInvoice` nutzt `project_id` nur zur Legal-Entity-Auflösung).
- **Projects-Commercials**- und **Budget-/Forecast-**Flächen sind überwiegend **Platzhalter** („Coming soon“).
- Ohne **Boundary** drohen Duplikation von Finance in Projects oder fehlender Projektbezug für **Soll/Ist/Plan**.

### 3.2 Warum jetzt

- **Vor FPBF1** muss die **fachliche und technische Verankerung** des Projektbezugs auf der Finance-Rechnung und die Rolle von **Projekt-Freigaben** geklärt sein.
- Diese Alignment-Linie ist **vorgelagert** zu **Plan-/Budget-Foundation** und **Budget-vs-Ist**.

---

## 4. Optionen A / B / C

### 4.1 Option A — Finance bleibt Ursprung, Projects wird Review- und Tracking-Schicht (**bevorzugt**)

**Beschreibung:** Rechnungen, Mahnungen und Zahlungen bleiben vollständig in **Finance**. Projects erhält projektbezogene **Sicht**, **Freigabe-Gates** und **Tracking-/Cost-Forecast-Logik** auf Basis **derselben Finance- und Projekt-Daten** (Lesen + projektseitige Review-Entscheidungen, keine zweite Buchhaltung).

| Stärken | Risiken |
|---------|---------|
| Entspricht den fixierten Nutzer-Vorgaben | Erfordert sauberes **Projektbezugs-Modell** auf Finance-Dokumenten |
| Klare Verantwortungstrennung | **Projekt-Freigabe-Status** muss strikt von **Finance-Belegstatus** getrennt werden |
| Vermeidet doppelte Finanzlogik | Genehmigungsworkflow muss in **Phase 1** technisch präzise werden |

### 4.2 Option B — Projects erhält Teil-Erzeugungslogik für Rechnungsdaten

**Stärken:** Nahe am Projektkontext.  
**Risiken:** Verwischt Grenzen, Duplikationsgefahr — **nicht** mit der aktuellen Nutzer-Leitplanke vereinbar.

### 4.3 Option C — Projects als weitgehend eigenständiger Commercials-/Finance-Sidecar

**Stärken:** Große UI-Sicht im Projekt.  
**Risiken:** Zu breit, hohes Duplikationsrisiko — **nicht** gewünscht.

### 4.4 Entscheidung (FPIBAT0)

**Bevorzugt: Option A.**  
Finance bleibt die **einzige operative Finanzquelle** für Rechnung, Mahnung und Zahlung. Projects wird **Sicht-, Review- und Tracking-Ebene**, nicht zweites Finance-System.

---

## 5. Antworten auf die Alignment-Fragen (Leitentscheidungen, ohne Implementierung)

| Frage | Leitentscheidung (FPIBAT0) |
|-------|----------------------------|
| **Wie wird der Projektbezug auf der kanonischen Finance-Rechnung modelliert?** | **Persistente** `project_id` (oder fachlich gleichwertige, eindeutige Verknüpfung) auf **`public.finance_invoices`** als Zielbild; Erfassung in **Finance** beim Anlegen/Bearbeiten der Rechnung. **Ohne** diese Verknüpfung keine belastbare projektbezogene AR-Linie für Soll/Ist/Plan. |
| **Wo sitzt die Projektfreigabe im Finance-Flow?** | Als **separater** „Projekt-Approval“-Status (oder gleichwertiges Gate), der **vor** dem Übergang in einen für den Kunden bindenden Finance-Status liegt — typischerweise **vor** „Versand“/„finaler Ausgabe“; exakte Statusmaschine ist **Phase-1-JSON**. Wichtig: **nicht** mit `draft`/`sent`/`paid` vermischen, sondern orthogonal modellieren (z. B. eigene Spalte/Tabelle für Projekt-Freigabe). |
| **Wie werden Projektleiter und Vertreter bestimmt und referenziert?** | Siehe **§6 Repo-Prüfung**: im Repo existieren **Projektmitgliedschaften** mit Rollen; ein dediziertes „Vertreter“-Feld **ohne** weitere Definition ist **nicht** als eigenes Schema identifiziert — **Phase 1** muss fachlich festlegen, welche Rollen/Mitarbeiter Freigaben auslösen (z. B. `project_lead` + benannte Stellvertretung über Rolle oder Delegationstabelle). |
| **Welche Werte zeigt Projects nur an?** | Rechnungsbeträge, Status, Fälligkeit, Zahlungseingänge (read-only), Verbindlichkeiten/Ausgänge soweit projektbezogen ableitbar, **Plan/Soll** sobald FPBF0 umgesetzt, **Ist** aus Finance- und Projekt-Ist-Quellen — **keine** Zahlungsausführung in Projects. |
| **Unterschied Finance-Forecast vs. Project Cost-Forecast?** | **Finance-Forecast** (z. B. FFEC-Kern): erwartete Zahlungsströme aus **kanonischen Finance-Signalen**, eng begrenzt in den Closure-Dokus. **Project Cost-Forecast**: projektinterne **Kosten-/Ressourcen-/Leistungsprognose** zur Steuerung des Projekts — **andere** fachliche Fragestellung; Darstellung in Projects, Datenbezug wo möglich über **Projekt-ID** und Kostenstellen/LE, **ohne** die Finance-Expected-Logik zu duplizieren. |
| **Welche Projects-Flächen sind Kandidaten für Tracking?** | Siehe §6 — Commercials-Hauptnavigation, `budget-forecast`, `rechnungsvorschlaege`, `billing-triggers`, `subcontracts`, Reports `budget-vs-ist`, `plan/forecast` sind **aktuell** größtenteils Platzhalter oder Einzelfunktionen; **Kandidaten** für spätere **read-only/review**-Ausbauten, sobald Datenlage steht. |
| **Welche Queries/Tabellen später gemeinsam?** | **Eine Wahrheit:** `public.finance_invoices` (+ Items, Payments) für AR-Ist; **FPBF-Planzeilen** für Soll; **Projects**-Metadaten/Mitgliedschaften für Rollen und Projektfilter — **keine** zweite Rechnungstabelle in Projects. |

---

## 6. Repo-nahe Rollen- und Modellprüfung (FPIBAT0-02)

### 6.1 Projektleiter und Vertreter — was im Repo abbildbar ist

| Befund | Quelle / Hinweis |
|--------|------------------|
| **Projektmitgliedschaften** mit Rollen | Tabelle `public.project_members` mit `member_role`. Über `updateProjectMemberRole` sind u. a. `project_lead`, `site_manager`, `tpl`, `pl`, `bl`, `Admin`, `Office` erlaubt — `src/app/(main)/dashboard/projects/members/actions.ts`. |
| **„Projektleiter“-Semantik in Hilfsfunktionen** | SQL-Hilfen ordnen u. a. `project_lead`, `site_manager`, `pl`, `bl`, `tpl` der „Leader“-Klasse zu — z. B. `is_project_leader`-Logik in Kalender-RPCs (`supabase/migrations/20260115141000_phase_a_project_calendar_fetch_rpc.sql`). |
| **Vertreter / Stellvertretung** | **Kein** eigenes Feld „Vertreter“ oder Delegations-Tabelle wurde in dieser Prüfung in den zentralen Projekt-Member-Pfaden gefunden. **Offen für Phase 1:** explizite Zuordnung „wer darf stellvertretend freigeben“ (z. B. zweite Rolle, Delegationstabelle oder Policy auf `employee_id`/Profil). **Keine Spekulation** über ein bereits fertiges Vertretermodell. |

### 6.2 Rechnungsfreigabe — technischer/fachlicher Andockpunkt

| Befund | Hinweis |
|--------|---------|
| **Kanonical invoice lifecycle** | Status über `public.finance_invoices` und RPCs wie `finance_set_invoice_status` (siehe FPSL0 / Invoice-Actions). |
| **Dediziertes Projekt-Approval** | Im geprüften Stand **kein** separates Projekt-Freigabefeld auf `finance_invoices` — **Lücke**, die **vor** oder **mit** Einführung `project_id` in einem Implementierungs-JSON adressiert werden sollte. |
| **Sinnvoller Gate-Punkt (Zielbild)** | Nach **fachlicher Fertigstellung** der Rechnung im Entwurf, **vor** oder **bei** dem Übergang zu einem für den externen Versand relevanten Status — **genaue** Reihenfolge ist Phase-1-Festlegung. |

### 6.3 Projects-Flächen — Tracking-Kandidaten vs. Platzhalter

| Route / Bereich (Auszug) | Einschätzung |
|----------------------------|--------------|
| `.../commercials`, `billing-triggers`, `subcontracts` | Strukturierte Einstiege; **inhaltliche** Tiefe für monetäre Tracking-Gesamtsicht ist mit FPSL0 **noch nicht** als geschlossen belegt — **Kandidaten** für read-only/review nach Datenanbindung. |
| `.../commercials/budget-forecast`, `.../rechnungsvorschlaege`, `.../plan/forecast` | **Platzhalter** („Coming soon“) — spätere **Cost-Forecast**-/Vorschlags-UI, nicht Ursprung der Finance-Rechnung. |
| `projects/reports/budget-vs-ist` | **Platzhalter** — spätere Vergleichssicht, abhängig von Plan-/Ist-Grundlagen (FPBF/FBAS). |
| `projects/.../members` | **Real** für Rollenpflege — **Grundlage** für Freigabe-Berechtigte. |

### 6.4 Finance-Quellen für projektbezogene Ein-/Ausgänge

- **Eingang (AR):** `public.finance_invoices`, `public.finance_payments` (Leselogik etabliert; Schreibpfad Payments laut FPSL0 ggf. noch zu implementieren).
- **Ausgang (AP):** `finance-core-accounts-payable` und Vendor-Stränge — projektbezogene Filter/Verknüpfung wo in Schema vorhanden (Detail in Phase 1).
- **Queries:** Loader mit `legalEntityId` / `projectId` wo bereits vorgesehen — Erweiterung konsistent mit FPBF0-Achsen.

---

## 7. Boundary- und Datenfluss-Matrix (FPIBAT0-03)

**Legende:** **F** = Finance (Ursprung/Bearbeitung), **P** = Projects (Sicht/Review/Tracking), **—** = nicht in dieser Domäne.

| Objekt / Konzept | Entsteht / gepflegt (Ursprung) | Anzeige / Transparenz in Projects | Freigabe / Review (Projektleiter/Vertreter) | Bemerkung |
|------------------|--------------------------------|-------------------------------------|---------------------------------------------|-----------|
| **Rechnung (kanonisch)** | **F** | **P** (read-only Liste/Detail-Spiegel) | **P** (Projekt-Gate) + **F** (finale Freigabe/Versand) | Keine zweite Rechnung in P |
| **Mahnung** | **F** | **P** optional Hinweis/Link | — | Mahnwesen nur **F** |
| **Zahlungseingang** | **F** | **P** Status/Transparenz | — | Keine Zahlung in **P** |
| **Eingang (Cash-In, Forderung)** | **F** | **P** aggregiert pro Projekt | — | Über `project_id` auf Rechnung |
| **Ausgang (AP/Vendor)** | **F** | **P** soweit projektbezogen ableitbar | ggf. **P** Kostenfreigabe *fachlich* separat klären | Kernbuchung **F** |
| **Soll / Plan** | **F** (FPBF-Zeilen) + ggf. Projekt-Planmetadaten | **P** Dashboard | Review je Policy | Eine Planwahrheit pro Achse |
| **Ist** | **F** (Belege, Zahlungen) | **P** | — | Abgeleitet aus **F** |
| **Cost-Forecast (Projekt)** | **P**-geführte Prognose *auf Basis* gemeinsamer Projekt-/Kostendaten | **P** | **P** | Nicht gleich FFEC-Finance-Forecast |
| **Finance-Forecast (FFEC)** | **F** | optional KPI-Link | — | Scope siehe FFEC-Dokus |

---

## 8. Cost-Forecast vs. Finance-Forecast (Kurzabgrenzung)

| | **Finance-Forecast / Expected** (FFEC-Linie) | **Project Cost-Forecast** (Zielbild) |
|---|-----------------------------------------------|--------------------------------------|
| **Zweck** | Erwartete **Zahlungsströme** aus Finance-Signalen | Erwartete **Projektkosten**/-belastung für Steuerung |
| **Primäre Quelle** | AR/AP/Payment-Signale kanonisch Finance | Projektaufgaben, Ressourcen, Verträge, ggf. Anbindung an gleiche LE/Projekt |
| **UI-Ort** | Finance `expected-cash-flows` etc. | Projects `plan/forecast`, Commercials |
| **Duplikat vermeiden** | Keine zweite FFEC-Engine in Projects | Projects nutzt **keine** Zahlungslogik; nur **projektliche** Forecast-Semantik |

---

## 9. Phase-1-Scope-Contract (inhaltlich, ohne Implementierung)

### 9.1 Kern (basic_core)

- Boundary Finance vs. Projects (dieses Dokument).
- Projektbezug auf kanonischer Finance-Rechnung **definiert** (Ziel: `project_id` o. Ä.).
- Rechnungsfreigabe durch PL/Vertreter **fachlich** definiert (orthogonal zu Finance-Status).
- Projects als **Finanzübersicht/Tracking**-Schicht.
- Cost-Forecast in Projects **abgegrenzt** von Finance-Forecast.
- **Keine** Zahlungs-/Mahnlogik in Projects.

### 9.2 Plus später (plus_later)

Erweiterte Commercials, komplexere Workflows, mehrdimensionale Kostenmodelle, Szenarien, tiefere Review-Prozesse.

### 9.3 Ausgeschlossen (out_of_scope) — dieses Alignment

Zahlung in Projects, Mahnwesen in Projects, zweite Rechnungswelt, vollständige Commercials-Plattform, Budget-vs-Ist-Implementierung, FPBF-Implementierung, Migration, UI, Approval-Flow-Implementierung.

---

## 10. Nächste Implementierungsblöcke (ableitbar, keine Pflicht in dieser Session)

1. **Technischer Projektbezug** auf `public.finance_invoices` + minimale Finance-UI-Anbindung.  
2. **Projekt-Freigabe-Foundation** (Datenmodell + Rechte), getrennt von Finance-Belegstatus.  
3. **Projects-Finanztracking** (read-only erste Ausbaustufe) an gebundener Rechnungs-/Zahlungslage.  
4. **Cost-Forecast**-UI-Skelett mit klarer Abgrenzung zu FFEC.

---

## 11. Verifikation

| Prüfung | Erwartung |
|---------|------------|
| `npm run lint` | grün |
| `npm run build` | grün |

---

## 12. Änderungshistorie

| Datum | Version | Inhalt |
|-------|---------|--------|
| 2026-03-30 | 1.0 | Erst-Alignment FPIBAT0 |
