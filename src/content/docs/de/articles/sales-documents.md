# Vertriebsbelege

**Überblick:** Angebote, Aufträge, Lieferscheine, Rechnungen, Gutschriften und Mahnungen bilden den Verkaufsweg unter **Auftrag**.

## Einstiege

| Beleg | Route |
| --- | --- |
| Angebote | `/dashboard/finance/finance-core-offers` |
| Bestellungen | `/dashboard/finance/finance-core-orders` |
| Lieferscheine | `/dashboard/finance/finance-core-delivery-notes` |
| Rechnungen | `/dashboard/finance/finance-core-invoices` |
| Gutschriften | `/dashboard/finance/finance-core-credit-notes` |
| Mahnungen | `/dashboard/finance/finance-core-dunning` |
| Offene Posten | `/dashboard/finance/open-items` |

## Betreff

Angebot, Auftrag und Rechnung haben ein optionales Feld **Betreff** (max. 200 Zeichen). In Listen und Auswahlfeldern steht er neben der Belegnummer (`A-1042 · Dachsanierung`). Auf dem PDF erscheint die Zeile nur, wenn ein Betreff gesetzt ist.

Auswahlfelder für Angebot/Auftrag filtern nach dem gewählten Kunden. Ohne Kunde bleibt die Auswahl leer („Zuerst Kunden wählen“).

## Dateien am Vorgang

Anhänge zu diesen Belegen erscheinen in der [Dateiablage](articles/files-overview.md) unter **Vorgänge**, sofern Sie den Beleg im ERP öffnen dürfen.

## Siehe auch

- [Finanzen – Auftrag und Steuerung](articles/finance-overview.md)
- [Vorlagen – Übersicht](articles/templates-overview.md)
- [Dateiablage](articles/files-overview.md)
- [CRM](articles/crm-overview.md)
