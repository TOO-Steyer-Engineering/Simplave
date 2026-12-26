# Open Items – Fachdefinition (Phase 1)

**Version:** 2026-03-29  
**Quelle:** `finance_blocks_A_B_cursor.json` (Block A)

---

## 1. Scope Phase 1 / MVP

**Open Items** im ersten produktiven Scope sind **offene Ausgangsrechnungen** aus `public.finance_invoices`.

### 1.1 Im Scope enthalten

| Dokumenttyp | Tabelle | Status „offen“ |
|-------------|---------|-----------------|
| Ausgangsrechnung | public.finance_invoices | `sent` |

### 1.2 Bewusst ausgeschlossen (Phase 1)

| Ausgeschlossen | Begründung |
|----------------|------------|
| draft | Noch nicht versendet, nicht fällig |
| paid | Vollständig bezahlt, erledigt |
| void | Storniert, irrelevant |
| overdue (als Status) | Wird berechnet (due_date &lt; heute), kein separater persistierter Status |
| finance.invoices (Legacy) | Nicht kanonisch; parallel zu public.finance_invoices |
| Gutschriften (Credit Notes) | Fachlich getrennt; spätere Gegengerechnung optional |
| Proforma-Rechnungen | Noch keine echte Forderung |
| Andere Forderungstypen | Keine klare Definition im aktuellen Modell |

---

## 2. Definition „offen“

Eine Rechnung gilt als **offen**, wenn:

- `status = 'sent'` (versendet, noch nicht als bezahlt markiert)
- Der **offene Betrag** &gt; 0 ist (siehe Abschnitt 3)

---

## 3. Offener Betrag

```
offener_betrag = total_cents - summe_zugeordneter_zahlungen
```

- **total_cents**: `total_cents` aus `public.finance_invoices` (Betrag in Cents/Minor Units)
- **summe_zugeordneter_zahlungen**: Summe aller `amount` aus `public.finance_payments`, wo
  - `invoice_id = Rechnungs-ID`
  - `status = 'succeeded'`
  - Betrag in Cents: `ROUND(amount * 100)` (Payments speichern `amount` als Dezimal)

Falls keine Zahlungen zugeordnet sind: `offener_betrag = total_cents`.

**Teilzahlungen:** Werden korrekt berücksichtigt. Die Rechnung bleibt „offen“, solange `offener_betrag > 0`.

---

## 4. Überfälligkeit

Eine offene Rechnung ist **überfällig**, wenn:

- `due_date IS NOT NULL` und `due_date < HEUTE`
- `due_date IS NULL`: nicht als überfällig klassifiziert (konservativ)

### 4.1 Teilmengen (z. B. Central Steering)

Die **Gesamtsumme** offener Posten (`sumOpenCents` in `computeArSnapshotFromItems`) umfasst alle Zeilen. Die **Aufteilung** nach Fälligkeit zum Stichtag `asOf` gilt nur bei gesetztem `due_date`:

- überfällig / fällig am Stichtag / noch nicht fällig (`due_date` > `asOf`).

Posten **ohne** `due_date` (NULL/leer) sind in diesen drei Teilmengen **nicht** enthalten; ihr Betrag wird separat ausgewiesen (`openNoDueDateCount` / `openNoDueDateSumCents`), damit die Summe der Teilmengen zur Gesamtsumme konsistent dokumentierbar ist.

---

## 5. Zustände einer Rechnung (Zusammenfassung)

| Zustand | Bedingung | KPI-relevant |
|---------|-----------|--------------|
| Offen, nicht überfällig | status=sent, offener_betrag&gt;0, due_date ≥ heute oder NULL | Ja |
| Offen, überfällig | status=sent, offener_betrag&gt;0, due_date &lt; heute | Ja |
| Vollständig bezahlt | status=paid oder offener_betrag=0 | Nein |
| Storniert | status=void | Nein |
| Entwurf | status=draft | Nein |

---

## 6. Dokumenttypen und Status (Phase 1)

| Dokumenttyp | Status im Scope | Offener-Betrag-Logik |
|--------------|-----------------|----------------------|
| Ausgangsrechnung (finance_invoices) | sent | total_cents − allocated payments |

---

## 7. Grenzfälle (bewusst außerhalb des Scopes)

| Grenzfall | Entscheidung |
|------------|--------------|
| Negative total_cents | Ausgeschlossen; bei Bedarf separat prüfen |
| Zahlungen ohne invoice_id | Nicht als Zuordnung für Open Items |
| Refunded Payments | Nicht von offenem Betrag abgezogen (status=succeeded zählt) |
| finance.invoices (Legacy) | Nicht einbezogen |
| Globale Open Items über alle Dokumentfamilien | Phase 1 nur Ausgangsrechnungen |

---

## 8. Erweiterbarkeit (für spätere Phasen)

- Gutschriften: Gegengerechnung oder Netto-Sicht möglich (aktuell nicht integriert, siehe RECEIVABLES_STATUS_MODEL.md)
- Dunning-Zuordnung: Später verknüpfbar
- Receivables-Statusmodell: Siehe docs/finance/RECEIVABLES_STATUS_MODEL.md
- Zusätzliche Forderungstypen: Nur bei klarer fachlicher Definition

---

## 9. Datenquellen (kanonisch)

| Metrik | Quelle |
|--------|--------|
| Rechnungsstammdaten | public.finance_invoices |
| Zugeordnete Zahlungen | public.finance_payments (invoice_id, status=succeeded) |
| Kunde/Gegenpartei | public.finance_customers (via customer_id) |

---

## 10. UI: Core Operations Hub (`/dashboard/finance/open-items`)

Die Seite **Offene Posten** ist der **operative Core-Hub** für Forderungsbearbeitung auf Basis dieses Dokuments und `listOpenItems` (`open-items-service.ts`). URL-Parameter, CSV-Export (`export.csv`) und gespeicherte Ansichten (kanonische Keys in `receivables-saved-views.ts`, inkl. optional `asOf`, `dueSlice`, `legacyDunning`) spiegeln **dieselbe** Filtersemantik — keine zweite Datenlogik.

**Explizit keine Management-Gesamtwahrheit, kein Forecast und kein Netto-KPI** auf dieser Fläche. Mahnungen (Dunning) bleiben eine **getrennte Legacy-Domäne**; siehe `BASIC_VS_PLUS_RECEIVABLES_DUNNING.md` und `DUNNING_RECEIVABLES_MAPPING.md`.

---

## 11. Follow-up-/Workflow-Scope (Phase 0)

Kanonischer Vertrag: **eine** Filter-/Saved-View-Semantik (dieselben Parameter wie Liste und Export), **keine** zweite Datenlogik — siehe §10 und `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md` (Filter-/Saved-View-Vertrag, No-Gos, erste Implementierungsstufe).

**Phase-1-Umsetzung:** Gespeicherte Ansichten auf der Open-Items-Route bei Finance Plus, kanonische Hilfsfunktion `buildOpenItemsCanonicalQueryFromPageParams` — siehe `FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md`.
