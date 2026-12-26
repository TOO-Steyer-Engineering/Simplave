# Legal Runtime – P2.Final Performance & Skalierungsreserve

## Bewusste Entscheidung (P2F-05)

Zusätzliche DB-Pushdown-/Aggregations-Optimierungen für P2.11–P2.16-Pfade werden in diesem Abschlussblock **nicht** weiter verändert, um **Semantik-Risiken** (Filter-/Sortierreihenfolge, SLA-Herleitung, virtuelle SLA-Zeilen) zu vermeiden.

## Aktueller Stand (Kurz)

- Work-Queue: In-Memory-Filterung über geladene Resolution-Mengen mit Obergrenzen in den Resolvern – für typische Tenant-Größen ausreichend, dokumentiert als bekanntes Skalierungsmodell.
- Governance-Reporting und Capacity nutzen dieselbe Datenbasis wie die Queue; Konsistenz hat Vorrang vor mikroskopischen SQL-Mikrooptimierungen ohne Spezifikation.

## Wann nachoptimieren?

- Messbare Latenz in Produktion über definierte Schwellen (z. B. p95 > Zielwert für Tenant-Legal-Runtime-Seite).
- Klare Spezifikation der gewünschten Semantik pro Filter/Sortierung **nach** Pushdown.

## Nicht empfohlen

- „Schnelle“ Änderungen an Limits ohne Lasttests und ohne Abgleich mit Saved Views / Presets / Playbooks.
