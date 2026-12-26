# Dunning ↔ Receivables – Status-Mapping und Grenze

**Version:** 2026-03-29  
**Quelle:** `dunning_integration_v2_cursor.json` (Phase 2), `finance_dunning_receivables_data_bridge_phase0_alignment.json` (Phase 0), `finance_dunning_receivables_data_bridge_phase1_bundle.json` (Phase 1–3), `finance_dunning_receivables_data_bridge_phase1_docs_closure_implementation.json` (Doku-Abschluss)

---

## 1. Übersicht

Receivables und Dunning nutzen **getrennte** Statussysteme und Datenquellen. Es erfolgt **keine** tiefe Verschmelzung. Dieses Dokument beschreibt das Mapping für operative Anzeige und Handover.

**Compliance-/Governance-/Auditability-Block (Phase 0):** Kanonische Scope-/No-Go-Festlegung — siehe `FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md` (keine Vermischung mit KPI-/Trend-/Forecast-Themen).

---

## 2. Receivables-Statusmodell

| Status | Bedeutung | Quelle |
|--------|-----------|--------|
| `open` | Offen, vollständig unbezahlt, nicht überfällig | Abgeleitet aus public.finance_invoices + finance_payments |
| `partial` | Teilweise bezahlt | Abgeleitet |
| `overdue` | Überfällig (offen oder teilweise) | Abgeleitet (due_date < heute) |
| `settled` | Ausgeglichen | Abgeleitet |

**Quelle:** `docs/finance/RECEIVABLES_STATUS_MODEL.md`, `src/lib/finance/open-items-service.ts`

---

## 3. Dunning-Status (Legacy)

| Status | Bedeutung | Quelle |
|--------|-----------|--------|
| `draft` | Entwurf | finance.dunning_notices |
| `sent` | Versendet | finance.dunning_notices |
| `paid` | Bezahlt | finance.dunning_notices |
| `void` | Storniert | finance.dunning_notices |

**Quelle:** `finance.dunning_notices`, `src/app/(main)/dashboard/finance/finance-core-dunning/`

---

## 4. Datenquellen-Grenze

| Bereich | Tabelle/Schema | Invoice-Referenz |
|---------|----------------|------------------|
| Receivables / Open Items | public.finance_invoices | Kanonisch |
| Dunning (Legacy) | finance.dunning_notices | finance.invoices (FK) |
| Zahlungen (kanonisch) | public.finance_payments | public.finance_invoices |
| Optionale Zuordnung (Phase 1–3) | public.finance_receivables_dunning_bridge | Explizite Mapping-Zeile `public_invoice_id` ↔ `finance_invoice_id` (kein Ersatz für eine verschmolzene Rechnungswelt) |

**Wichtig:** `finance.invoices` und `public.finance_invoices` sind **unterschiedliche** Rechnungstabellen. Es gibt **keine** direkte FK-Spalte auf der jeweils anderen Rechnung (kein „eingebettetes“ gemeinsames Invoice-Feld).

- **Ohne Mapping-Zeile** in `finance_receivables_dunning_bridge` gilt für die betreffende Receivables-Zeile: kein gemeinsamer technischer Schlüssel — Handover nur über Navigation/Kontext (`context`), keine Receivables-`invoice_id` in der URL.
- **Mit Mapping-Zeile** (§9): dieselbe Grenze fachlich, aber technisch gibt es eine **explizite** Zuordnung; darauf dürfen read-only Anzeige und kontrollierter Prefill aufbauen — **nicht** auf stiller Rechnungsnummern-Heuristik.

---

## 5. Kennzeichnungen für operative Anzeige

| Kennzeichnung | Bedeutung | Ermittlung |
|---------------|-----------|------------|
| **mahnfähig** | Fall ist fachlich für Mahnung geeignet | overdue + open_amount > 0 (siehe DUNNING_ELIGIBILITY_V2.md) — **nur** aus `public.finance_invoices` / Open-Items-Logik |
| **Legacy-Mahnung** (Hinweis in Open Items / Reporting) | Ob zu einer Receivables-Zeile bereits Legacy-Dunning existiert | **Nur** wenn eine **Mapping-Zeile** in `finance_receivables_dunning_bridge` existiert **und** die Leselogik über `finance.dunning_notices` greift (§9). **Ohne** Mapping-Zeile: keine belastbare „in Mahnung“-Aussage zu dieser Zeile. |
| **nicht eligible** | Nicht mahnfähig | Noch nicht überfällig ODER bereits bezahlt/storniert |

**Abgrenzung:** „Mahnfähig“ und „Legacy-Mahnung“ sind **getrennte** Dimensionen: Eligibility ändert sich nicht durch die Brücke (`DUNNING_ELIGIBILITY_V2.md`). Die Spalte „Legacy-Mahnung“ ist ein **zusätzlicher** read-only Hinweis, sobald Mapping + Dunning-Daten technisch vorliegen.

---

## 6. Handover-Mapping

| Von | Nach | Art |
|-----|------|-----|
| Receivables Reporting | Dunning-Liste / Dunning neu | Deep Link (URL) |
| Open Items (eligible Zeile) | Dunning neu | Deep Link |
| Collections-Fokus | Dunning | Deep Link |

### 6.0 Ohne Mapping-Zeile vs. mit Mapping-Zeile (§9)

| Situation | Prefill (`finance_invoice_id` in der URL) | Spalte / Hinweis „Legacy-Mahnung“ |
|-----------|---------------------------------------------|-------------------------------------|
| **Keine** Zeile in `finance_receivables_dunning_bridge` für diese `public.finance_invoices.id` | **Nein** — nur `context`; manuelle Auswahl im Legacy-Katalog (`finance.invoices`) | Keine brückenfähige Aussage: Anzeige „Keine Zuordnung“ bzw. kein technisch gedeckter Legacy-Hinweis |
| **Mit** Mapping-Zeile | **Ja**, wenn der serverseitig erzeugte Link `prefill_finance_invoice_id` setzt (nur aus bekannter Brücken-Zuordnung, keine Heuristik) | **Ja**, read-only aus `finance.dunning_notices` über die Brücke (§9) |

Die frühere pauschale Formulierung „kein Prefill“ gilt **nur** für den ersten Fall (**ohne** Mapping-Zeile) bzw. für alle Zeilen, für die **keine** Zuordnung existiert.

### 6.1 Nutzererwartungen — ohne Mapping-Zeile (reine Bridge-UX)

Gilt für Zeilen **ohne** Eintrag in `finance_receivables_dunning_bridge` (und allgemein für das Verhalten ohne brückenfähige Daten):

| Erwartung / Rückfrage | Sachliche Antwort |
|------------------------|-------------------|
| **„Warum öffnet jede Zeile denselben Link zur Mahnung?“** | Der Deep Link führt zur Legacy-Neuanlage; er transportiert **keine** Receivables-`invoice_id`. Die gleiche Basis-URL pro Zeile ist **kein** technischer Fehler. |
| **„Warum ist meine Rechnung nicht vorausgewählt?“** | **Kein Prefill:** Es fehlt eine explizite Mapping-Zeile; das Formular bezieht sich auf `finance.invoices` — manuelle Auswahl im Legacy-Katalog. |
| **„Steht die Forderung schon in Mahnung?“** | **Nicht technisch belegbar** für diese Zeile ohne Mapping: keine belastbare Zuordnung zu Legacy-Dunning. |

### 6.2 Mit Mapping-Zeile (Datenbrücke, §9)

| Erwartung / Rückfrage | Sachliche Antwort |
|------------------------|-------------------|
| **Prefill** | Wenn die App den Handover mit `prefill_finance_invoice_id` ausgibt, ist die zugehörige Legacy-Rechnung **vorausgewählt** (änderbar im Formular). |
| **„Schon in Mahnung?“** | Die Spalte „Legacy-Mahnung“ zeigt read-only den abgeleiteten Stand **nur** über Mapping + `finance.dunning_notices` — **kein** Ersatz für eine verschmolzene Statuswahrheit. |
| **Manuelle URL** | Ein Nutzer kann theoretisch `prefill_finance_invoice_id` setzen, wenn die ID im Legacy-Katalog sichtbar ist; produktiv intendiert ist der Pfad über **serverseitig** gebaute Links aus der Brücke. |

---

## 7. Verbote (Forbidden Scope)

- Keine tiefe Verschmelzung beider Statussysteme
- Keine unsichtbaren Abhängigkeiten, die nur aus UI abgeleitet werden
- Keine mehrdeutigen Statusanzeigen ohne dokumentierte Quelle
- Keine Receivables-Status-Abhängigkeit von Legacy-Dunning

---

## 8. Phase 0 – Entscheidungs- und Alignment-Stand (historisch / Vorgaben)

Dieser Abschnitt dokumentiert die **Phase-0-Entscheidungen** (Abstimmung `finance_dunning_receivables_data_bridge_phase0_alignment.json`). Die **technische Umsetzung** der ersten Brückenstufen liegt in **§9** (Migration, Read-Pfad, UI). Die Regeln in **§8.3** beschreiben weiterhin, **was ohne belastbaren Anker verboten bleibt**; für Zeilen **mit** Mapping-Zeile und technisch gedeckter Leselogik gelten die dort genannten „Verbote“ für die **Darstellung** nicht — **ohne** Mapping-Zeile bleiben sie voll gültig.

### 8.1 Brückenstrategie (Entscheidungstabelle)

| Modell | Kurzbeschreibung | Bewertung für eine spätere erste Implementierungsstufe |
|--------|------------------|--------------------------------------------------------|
| **Mapping-Tabelle** | Explizite Zuordnung `public.finance_invoices` ↔ `finance.invoices` (Zeile pro belastbarer Kopplung) | **Bevorzugt** als Kern einer ersten Stufe (zusammen mit klarer Ankerregel, siehe §8.2). |
| **Optionales FK-Feld** | Zusätzliches FK- oder Referenzfeld auf einem vereinbarten Rechnungsmodell, sobald Produkt/Schema festliegt | **Bevorzugt** als mögliche Alternative oder Ergänzung zur Mapping-Tabelle — **nur** nach expliziter Schema-Entscheidung (nicht geraten). |
| **Lesebrücke nach Mapping** | Read-only Anzeige/Leselogik über gesicherte Zuordnung (Join nur nach Mapping/FK) | **Bevorzugt** als Minimalumfang **nach** Anker (Mapping oder FK). |
| **Einweg-Konsolidierung** | Daten in eine Welt überführen (ohne dauerhafte Neben-Welt) | **Vorerst nicht** als erste Stufe: hohe Migrationslast und Produktentscheidung; **verschoben** auf spätere Phasen. |
| **Status quo** | Keine technische Brücke; nur Bridge-UX und getrennte Welten | **Bleibt gültig**, bis Produkt/Schema eine Brücke freigibt; **kein** Ersatz für Mapping/FK-Entscheidung. |

**Priorisierte Empfehlung für eine spätere erste Implementierungsstufe:** Zuerst **Mapping-Tabelle und/oder FK-Entscheidung** auf dokumentiertem **Brückenanker** (§8.2), danach **read-only** Anzeige/Leselogik; **kontrollierter Prefill** nur bei **belastbarer** Zuordnung (gleiche Regeln wie in §8.3).

**Vorerst verworfen:** Jede **stille** Gleichsetzung über **Rechnungsnummer** ohne nachgewiesene Eindeutigkeit und ohne explizite Mapping-Zeile/FK.

**KPI-/Trend-/Forecast-/Management-Logik** ist **kein** Teil dieses Alignment-Blocks.

### 8.2 Brückenanker und Kundenmodell

**Zulässige Brückenanker** für eine spätere Implementierung sind **ausschließlich:**

- eine **explizite Mapping-Zeile** (belastbare 1:1- oder dokumentierte n:m-Regel pro Produktentscheidung), und/oder  
- ein **explizites FK- bzw. Referenzfeld**, sobald Schema und Semantik festgelegt sind.

**Ausdrücklich unzulässig** ohne Eindeutigkeitsnachweis im Betrieb: **Rechnungsnummern-Heuristik** („gleiche Nummer = gleiche Rechnung“) als stiller Anker.

**Kunden-Zusatzkomplexität:** `public.finance_customers` und `finance.customers` sind **getrennte** Modelle. Jede Brücke muss Kundenbezüge **explizit** abbilden (Mapping oder FK-Strategie) — **keine** stillschweigende Namens- oder Nummern-Gleichheit ohne Nachweis.

**Offen (bewusst):** Ob FK auf `public.finance_invoices`, auf `finance.invoices` oder ein gemeinsames kanonisches Rechnungsobjekt in späteren Phasen — **Produkt-/Schema-Entscheidung**, nicht im Code zu erraten.

### 8.3 UI- und Status-Behauptungsregeln

Solange die technischen Voraussetzungen **nicht** umgesetzt sind, gelten die **Verbote** aus der folgenden Tabelle.

| UI-/Status-Claim | Erlaubt erst wenn (Mindestvoraussetzungen) | Solange nicht erfüllt |
|------------------|---------------------------------------------|------------------------|
| **„in Mahnung“ / „bereits gemahnt“** (Bezug Receivables-Zeile ↔ Legacy-Dunning) | Gesicherte Zuordnung über §8.2-Anker **und** abfragbarer Dunning-Status zu **derselben** Legacy-Rechnung | **Ausdrücklich verboten** — keine Behauptung aus Receivables ohne diese Kette |
| **Prefill** von `invoice_id` / Legacy-Rechnung aus Receivables | Gleiche gesicherte Zuordnung wie oben; Prefill nur über definierte API/Form-Regel | **Ausdrücklich verboten** — kein Prefill aus Receivables-IDs ohne Brücke |
| **„Mahnfähig“** (Eligibility) | Wie heute: nur `public.finance_invoices` / Open-Items-Logik (`DUNNING_ELIGIBILITY_V2.md`) | Unverändert erlaubt; Eligibility ist **kein** „bereits gemahnt“-Zusatz — die **zusätzliche** Spalte „Legacy-Mahnung“ ist ein separater Brücken-Mechanismus (§9), nicht Teil der Eligibility-Definition |

**Nach §9 (Migration eingespielt, Mapping-Zeile vorhanden):** Für die jeweilige Zeile dürfen die **technisch gedeckten** read-only Claims und der optionale Prefill erscheinen, sofern die Implementierung in §9 beschrieben ist. **Ohne** Mapping-Zeile für eine Receivables-Zeile bleibt die Bridge-UX **ohne** belastbare Legacy-Hinweise zu genau dieser Zeile (wie in §6.1).

### 8.4 Scope-Vertrag für eine spätere erste echte Brückenstufe

**Darf** (Minimalumfang, nach Alignment und Produktfreigabe):

- Umsetzung der **Anker-Entscheidung** (Mapping-Tabelle und/oder FK gemäß §8.1/§8.2).  
- **Read-only** Anzeige/Leselogik (z. B. Anzeige „in Mahnung“, wenn Join über gesicherten Anker möglich).  
- **Kontrollierter Prefill** nur bei **belastbarer** Zuordnung (gleiche Bedingungen wie §8.3).

**Darf nicht** Bestandteil dieser ersten Stufe sein:

- Stille **Rechnungsnummern-Heuristik** ohne Eindeutigkeitsnachweis.  
- **Einweg-Konsolidierung** als Ersatz für eine klare Anker-Entscheidung (bleibt spätere Phase).  
- Automatische Erstellung von Mahnungen, vollautomatische Mahnstufen oder verschmelzende KPI-/Forecast-Logik über die Brücke (nicht Ziel dieses Vertrags).

### 8.5 Schema-, RLS- und Migrations-Voraussetzungen

Vor ausgeführten Migrationen müssen mindestens geklärt und umgesetzt sein:

| Bereich | Unverhandelbare Voraussetzungen |
|---------|--------------------------------|
| **Schema** | Tabellen/Constraints für Mapping und/oder FK gemäß Ankerentscheidung; Eindeutigkeit/Integrität wo fachlich nötig. |
| **Indizes** | Passend zu Join- und Lookup-Pfaden über Brückenanker (tenant-/mandantenfähig wie bestehende Finance-Objekte). |
| **RLS / Policies** | Lesende und schreibende Rechte auf Mapping und verknüpfte Objekte konsistent mit übrigem Finance-Modell; keine unsichtbaren Cross-Tenant-Lecks. |
| **Backfill / Alt-Daten** | Strategie für historische Rechnungen/Mahnungen ohne Mapping (read-only „unbekannt“, manuelle Nachpflege, oder bewusst ausgeschlossen — **Produktentscheidung**). |
| **Tests** | Mindestens Regression für Zuordnungslogik, RLS-Szenarien und UI-Verträge der ersten Brückenstufe (kein Leer laufen). |

**Dokumentarischer Scaffold-Plan:** Rollout erfolgt über Migration `finance_receivables_dunning_bridge`; kein automatischer Massen-Backfill ohne explizite Datenquelle.

---

## 9. Phase 1–3 – Umsetzung (technische Brücke, read-only Claims, optionaler Prefill)

| Phase | Inhalt | Artefakte |
|-------|--------|-----------|
| **1** | Mapping-Tabelle `public.finance_receivables_dunning_bridge` (tenant-sicher, UNIQUE je öffentliche bzw. Legacy-Rechnung), RLS wie `finance_core_can_manage`, Trigger auf Tenant-Konsistenz; **kein** automatischer Heuristik-Backfill | Migration `supabase/migrations/*_finance_receivables_dunning_bridge.sql`, Read-Pfad `src/lib/finance/dunning-receivables-bridge-read.ts` |
| **2** | Read-only Anzeige „Legacy-Mahnung“ in Offenen Posten / Forderungsreporting: Ableitung aus `finance.dunning_notices` nur bei vorhandener Brückenzeile; Status **draft**/**sent** = aktiv, **paid**/**void** = abgeschlossen; Filter „Mit aktiver Legacy-Mahnung“ | UI + i18n |
| **3** | Query `prefill_finance_invoice_id` zur Legacy-Neuanlage **nur** wenn `finance_invoice_id` aus der Brücke mitgegeben wird (Server-seitige Links); Formular-Vorauswahl nur wenn ID in der Legacy-Liste | `financeDunningNewHandover`, `finance-core-dunning/new/page.tsx` |

**Weiterhin verboten:** stille Rechnungsnummern-Zuordnung; KPI-/Forecast-Erweiterung über diese Brücke.

---

**Legacy-Tabelle (Vor-Phase-0) – weiterhin gültig:**

| Entscheidungsfeld | Warum es vor einer Brücke geklärt werden müsste |
|-------------------|--------------------------------------------------|
| **Gemeinsamer fachlicher Rechnungs-Schlüssel** | Ohne belastbare Zuordnung zwischen `public.finance_invoices` und `finance.invoices` (oder Konsolidierung auf ein Modell) ist „bereits in Mahnung“ nicht technisch sauber abbildbar. |
| **Strategie Migration vs. Verknüpfungstabelle** | Dauerhafte Neben-Nutzung zweier Welten vs. schrittweise Vereinheitlichung beeinflusst Schema, RLS und UI-Verträge. |
| **Anzeige- und Berechtigungsregeln** | Wer darf Brücken-Status sehen; wie werden historische Legacy-Daten erklärt. |

Die sichtbare **Bridge-UX** (Navigation, Kontextparameter, Boundary-Copy) bleibt davon unabhängig und ersetzt keine dieser Entscheidungen.

**Code-Verweise:** `src/lib/finance/dunning-receivables-bridge-contract.ts`, `src/lib/finance/dunning-receivables-bridge-read.ts`
