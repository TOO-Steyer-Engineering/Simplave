# FDRCF1 — Finance Dunning / Receivables Coherence Foundation

Block **FDRCF1** dokumentiert die bewusste Zwischenstrategie („guided two-worlds“): kanonische Forderungen aus Rechnung + Zahlung, Legacy-Mahnung über explizite Brücke.

## Pflicht-Zusammenfassung (repo_audit mandatory_summary_points)

### Repo-Ist vor diesem Block

- **Kanonischer Pfad:** `public.finance_invoices` + `public.finance_payments` (Status `succeeded`), Aggregation in `src/lib/finance/open-items-service.ts` (`listOpenItems`, Filter, Export).
- **Legacy-Mahnung:** `finance.dunning_notices` / `finance.invoices`, optional angereichert über `src/lib/finance/dunning-receivables-bridge-read.ts` und Tabelle `public.finance_receivables_dunning_bridge` (explizites Mapping, keine Heuristik).
- **Semantische Trennung:** Mahnfähigkeit auf der Open-Items-Seite = abgeleitet aus Fälligkeit/Restbetrag (`deriveCanonicalDunningEligibility` in `receivables-dunning-coherence.ts`), nicht aus Legacy-Dunning-Status.

### Ergebnis: Strategie

- **Guided two-worlds** bleibt bestehen: Vollständige Kanonisierung der Mahnlogik ist nicht Ziel dieses Blocks; Kohärenz durch klare Ableitung und Dokumentation.
- Kanonische Rechnungs-/Zahlungswahrheit bleibt die Basis für „offen“, „überfällig“ und „mahnfähig“.

### User-sichtbare Finance-Flächen (Ausrichtung)

- **Open Items** (`/dashboard/finance/open-items`): Hinweis `financeOpenItems.coherenceCanonicalHint` — kanonische Quelle vs. Legacy/Brücke.
- **Dunning (Legacy):** unverändert separates Datenmodell; Verweise aus Doku/UI bleiben auf Brücke/Handover begrenzt.

### Was bewusst Legacy/Bridge bleibt

- Mahnungsdokumente und Legacy-Rechnungskatalog (`finance.*`).
- Anzeige aktiver Legacy-Claims nur bei Mapping-Zeile + `enrichOpenItemsWithLegacyDunningBridge`.

### Follow-up vor starker Nutzung durch FPBF1/FBAS1

- Tiefere Produktisierung von Mahnungen oder Migration historischer Legacy-Daten ist **nicht** Teil von FDRCF1.
- Verlassen Sie sich für Plan/Actual auf kanonische Receivables; Legacy-Dunning nicht als zweite Wahrheit für offene Beträge.

## Technische Verweise

- `src/lib/finance/receivables-dunning-coherence.ts` — zentrale Mahnfähigkeits-Semantik.
- `docs/finance/DUNNING_RECEIVABLES_MAPPING.md` — Mapping und Grenzen.
