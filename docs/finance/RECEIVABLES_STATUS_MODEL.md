# Receivables / Open Items – Statusmodell

**Version:** 2026-03-23  
**Quelle:** `receivables_collections_expansion_cursor.json` (Phase 1)

---

## 1. Übersicht

Das **Receivables-Statusmodell** leitet sich ausschließlich aus den kanonischen Daten ab:

- `public.finance_invoices` (status, due_date, total_cents)
- `public.finance_payments` (invoice_id, amount, status=succeeded)

Es gibt **keinen** separaten persistierten Receivables-Status. Die Ableitung erfolgt zentral im Open-Items-Service.

---

## 2. Abgeleitete Receivables-Status

| Status | Bedingung | Bedeutung |
|--------|-----------|-----------|
| `open` | status=sent, offener_betrag=total_cents, due_date ≥ heute oder NULL | Offen, vollständig unbezahlt |
| `partial` | status=sent, 0 < offener_betrag < total_cents | Teilweise bezahlt |
| `overdue` | status=sent, offener_betrag > 0, due_date < heute | Überfällig (offen oder teilweise) |
| `settled` | offener_betrag = 0 oder status=paid | Ausgeglichen, nicht KPI-relevant |

**Hinweis:** `overdue` überschreibt nicht `open`/`partial` – eine Rechnung kann gleichzeitig `overdue` und `partial` sein. Im UI wird primär `overdue` als Warnstatus hervorgehoben.

---

## 3. Ableitungslogik (zentral)

```
offener_betrag = total_cents - sum(allocated succeeded payments)
is_overdue = due_date IS NOT NULL AND due_date < HEUTE
is_partial = offener_betrag > 0 AND offener_betrag < total_cents

receivables_status:
  - settled: offener_betrag = 0 (oder status=paid)
  - overdue:  offener_betrag > 0 UND is_overdue
  - partial:  offener_betrag > 0 UND is_partial UND NOT is_overdue
  - open:     offener_betrag > 0 UND offener_betrag = total_cents UND NOT is_overdue
```

---

## 4. Teilzahlungen

Teilzahlungen werden vollständig berücksichtigt:

- Jede succeeded-Zahlung mit `invoice_id` verringert den offenen Betrag
- Rechnungen mit 0 < offener_betrag < total_cents gelten als `partial`
- Keine verdeckte oder unsaubere Gegenrechnung

---

## 5. Gutschriften (Credit Notes)

**Aktueller Stand:** Gutschriften werden **nicht** gegengerechnet.

- `finance.credit_notes` referenziert `finance.invoices` (Legacy), nicht `public.finance_invoices`
- Keine belastbare technische Verknüpfung zwischen Credit Notes und kanonischen Rechnungen
- **Dokumentierte Zwischenstufe:** Keine Gegenrechnung; bei späterer Integration nur dann, wenn Datenbasis sauber nachweisbar ist

---

## 6. Dunning-Integration

- `finance.dunning_notices` referenziert `finance.invoices`
- Keine direkte Kopplung zu `public.finance_invoices` im aktuellen Modell
- Dunning-Status wird **nicht** in das Receivables-Statusmodell integriert
- Spätere Integration nur bei klarer fachlicher und technischer Definition

---

## 7. Aging-Buckets

Aging wird aus `due_date` und dem Zeitpunkt der Abfrage berechnet:

- **current**: due_date ≥ heute (noch nicht fällig)
- **1_30**: 1–30 Tage überfällig (due_date < heute, Differenz 1–30 Tage)
- **31_60**: 31–60 Tage überfällig
- **61_90**: 61–90 Tage überfällig
- **90_plus**: > 90 Tage überfällig

Bei `due_date = NULL`: Bucket `current` (konservativ).
