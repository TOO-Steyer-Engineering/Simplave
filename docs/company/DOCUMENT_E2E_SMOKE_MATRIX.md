# Document E2E Smoke Matrix (D18)

**Version:** 2026-03-08

## Szenarien

| ID | Szenario | CI-tauglich | Assertions |
|----|----------|-------------|------------|
| D18-S1 | Projekt mit explizitem Rechtsträger → Angebot → Finalisierung → Export | Ja (Unit) | legal_entity_id übernommen, Template aufgelöst, Snapshot vorhanden, Re-Export nutzt Snapshot |
| D18-S2 | Projekt ohne Rechtsträger → Primary-Fallback → Rechnung → Versand/Export | Ja (Unit) | Primary-Fallback nachvollziehbar, Snapshot vorhanden, PDF-Kontext stabil |
| D18-S3 | Stammdatenänderung nach Versand → Re-Export alter Rechnung | Ja (Unit) | Alte Rechnung inhaltlich stabil, Snapshot gewinnt vor Live |
| D18-S4 | legal_entity_specific Template vs tenant_default | Ja (Unit) | Passendes Template wird gezogen, Fallback funktioniert |
| D18-S5 | Legacy-Dokument ohne Snapshot | Ja (Unit) | Warning-Fallback, Provenance markiert legacy_live_fallback |

## Vorbedingungen / Fixtures

- Tests nutzen Vitest mit gemocktem Supabase-Client.
- Deterministische Daten ohne Zufallsabhängigkeiten.
- Keine Netzwerk-/DB-Abhängigkeiten in Unit-Tests.

## Test-Dateien

| Datei | Scope |
|-------|-------|
| `src/lib/company/document-chain.test.ts` | Document Chain Logik |
| `src/lib/company/document-provenance.test.ts` | Provenance Logik |
| `src/lib/company/snapshot.test.ts` | Snapshot Build/Validate |

## npm Scripts

| Script | Beschreibung |
|--------|--------------|
| `npm run test` | Alle Unit-Tests (inkl. D18) |

## Manuelle Prüfpfade

1. Mit Test-Tenant zwei Rechtsträger und ein legal_entity_specific Template anlegen
2. Projekt → Angebot → Rechnung → Re-Export-Kette manuell durchspielen
3. Stammdatenänderung nach Versand simulieren
4. Legacy-Fall ohne Snapshot gezielt verifizieren
