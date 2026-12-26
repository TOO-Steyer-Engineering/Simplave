# Dunning-Eligibility V2 – Fachdefinition

**Version:** 2026-03-29  
**Quelle:** `dunning_integration_v2_cursor.json` (Phase 1), `finance_dunning_receivables_data_bridge_phase0_alignment.json` (§ UI-/Status-Claims), `finance_dunning_receivables_data_bridge_phase1_docs_closure_implementation.json` (Doku-Abschluss)

---

## 1. Übersicht

Diese Definition regelt, welche Receivables/Open-Items-Fälle im ersten Dunning-v2-Scope als **mahnfähig** gelten.

Die Eligibility-Logik bezieht sich ausschließlich auf `public.finance_invoices` und den kanonischen Receivables-Pfad (Open Items Service). Dunning nutzt `finance.dunning_notices` mit Referenz auf `finance.invoices` (Legacy). Die Grenze bleibt dokumentiert (siehe DUNNING_RECEIVABLES_MAPPING.md).

---

## 2. Im Scope (mahnfähig)

Ein offener Posten gilt als **mahnfähig**, wenn alle folgenden Bedingungen erfüllt sind:

| Kriterium | Bedingung |
|-----------|-----------|
| Rechnungsstatus | `status = 'sent'` (versendet) |
| Offener Betrag | `open_amount_cents > 0` |
| Überfälligkeit | `due_date < HEUTE` (ist überfällig) |
| Receivables-Status | `overdue` oder `partial` (mit Überfälligkeit) |

**Vereinfacht:** Alle **überfälligen** offenen Posten mit Restbetrag > 0 sind mahnfähig.

---

## 3. Ausgeschlossen (nicht mahnfähig)

| Fall | Begründung |
|------|------------|
| `status = 'draft'` | Noch nicht versendet, nicht fällig |
| `status = 'paid'` | Vollständig bezahlt |
| `status = 'void'` | Storniert |
| `open_amount_cents = 0` | Bereits ausgeglichen |
| `due_date >= HEUTE` oder `due_date IS NULL` | Noch nicht überfällig |
| `receivables_status = 'open'` und nicht überfällig | Kein Mahnfall |
| `receivables_status = 'settled'` | Erledigt |

---

## 4. Teilzahlungen

- Teilzahlungen werden berücksichtigt (offener Betrag = total_cents − succeeded payments).
- Rechnungen mit `0 < open_amount_cents < total_cents` gelten als `partial`.
- Sofern überfällig, bleiben sie **mahnfähig**.

---

## 5. Bestehende Dunning-Fälle

- **Eligibility-Definition (dieses Dokument):** Die Kennzeichnung „mahnfähig“ wird **ausschließlich** aus `public.finance_invoices` / Open-Items-Logik abgeleitet — **ohne** Abfrage, ob im Legacy-Bereich bereits eine Mahnung existiert. Das ist **bewusst** so: Eligibility und „gibt es schon eine Legacy-Mahnung?“ sind **getrennte** Fragen.
- **Technisch (außerhalb dieser Definition):** Mit der Tabelle `public.finance_receivables_dunning_bridge` (siehe `DUNNING_RECEIVABLES_MAPPING.md` §9) kann eine **explizite** Zuordnung zu `finance.invoices` / `finance.dunning_notices` bestehen. Die **zusätzliche** UI-Spalte „Legacy-Mahnung“ nutzt das — sie **ändert** die Eligibility-Formeln in §2–§4 **nicht** und ist **kein** zusätzliches Eligibility-Kriterium.

---

## 6. In-/Out-of-Scope für v2

### Im Scope

- Klare Eligibility-Definition
- Kennzeichnung mahnfähiger Fälle in Open Items / Receivables Reporting
- Operativer Handover (Deep Link zu Dunning-Seite / Mahnung erstellen)
- Dunning-Fokusblock (Anzahl mahnfähiger Fälle, Link zu Handover)

### Out of Scope (bewusst)

- Automatische Erstellung von Mahnungen aus Receivables
- Technische Kopplung Receivables-Status ↔ Dunning-Status (als **eine** verschmolzene Statuswahrheit)
- **Innerhalb der Eligibility-Logik:** keine Prüfung „bereits Mahnung für diese Rechnung“ — die Definition bleibt rein Receivables-seitig (§5). Eine **separate** Anzeige über die Datenbrücke ist kein Bestandteil dieser Definition.
- Mahngebühren- oder Verzugszinslogik
- Vollautomatische Mahnstufen

---

## 7. Erweiterbarkeit

- Die Eligibility-Logik kann später um Mindesttage überfällig, Mindestbetrag oder Whitelist/Blacklist ergänzt werden.
- Eine spätere Migration von `finance.dunning_notices` auf `public.finance_invoices` würde die Grenze vereinfachen.

---

## 8. Bridge-UX und Datenbrücke (Hinweis)

- **Eligibility** (dieses Dokument) wird durch Handover, Brücke oder Prefill **nicht** geändert — sie bleibt in §2–§4 definiert.
- **Ohne Mapping-Zeile** (`finance_receivables_dunning_bridge` für die betreffende Receivables-Rechnung): Handover typischerweise mit gleicher Basis-URL und `context`, **ohne** `prefill_finance_invoice_id`, **ohne** belastbare Legacy-Mahnungs-Anzeige zu dieser Zeile (`DUNNING_RECEIVABLES_MAPPING.md` §6.1).
- **Mit Mapping-Zeile** (§9): Die UI kann **zusätzlich** read-only „Legacy-Mahnung“ und optional **Prefill** anzeigen — das ist **kein** Teil der Eligibility-Definition, sondern ein separater Mechanismus (`DUNNING_RECEIVABLES_MAPPING.md` §6.2, §9).

**Klarstellung:** Dasselbe Handover-Ziel für mehrere Zeilen **ohne** Mapping war und ist bewusst möglich; sobald ein Link **mit** `prefill_finance_invoice_id` ausgegeben wird, liegt eine **andere** URL-Signatur vor (nur bei Brücken-Zuordnung).

---

## 9. UI-/Status-Claims vs. Eligibility (Abgrenzung)

| Begriff / Mechanismus | Teil der Eligibility-Definition (§2–§4)? | Hinweis |
|------------------------|------------------------------------------|---------|
| **Mahnfähig** | **Ja** | Nur aus `public.finance_invoices` / Open-Items-Logik |
| **Legacy-Mahnung** (read-only Spalte / Filter) | **Nein** | Nur bei **Mapping-Zeile** + Leselogik; siehe `DUNNING_RECEIVABLES_MAPPING.md` §9 — **kein** zusätzliches Eligibility-Kriterium |
| **Prefill** zur Legacy-Neuanlage | **Nein** | Kein Bestandteil der Eligibility; optional nur mit expliziter Zuordnung (§9) |

Verbote und Anker-Regeln für **was ohne Zuordnung nicht behauptet werden darf**: `DUNNING_RECEIVABLES_MAPPING.md` §8.3 (historische Vorgaben) und §6 (Vor-/Nach-Brücke).
