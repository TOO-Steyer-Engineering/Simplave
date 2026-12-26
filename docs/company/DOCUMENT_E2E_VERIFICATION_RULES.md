# Document E2E Verification Rules (D23)

**Version:** 2026-03-08

## Verifikationsmatrix

| # | Szenario | Typ | Abgedeckt durch |
|---|----------|-----|-----------------|
| 1 | Offer erstellt/geladen mit Legal Entity + Template + Effective Context | quote | document-chain.test.ts |
| 2 | Invoice erstellt/geladen mit Provenance + Snapshot + Legal Entity | invoice | snapshot.test.ts, document-provenance.test.ts |
| 3 | Statuswechsel mit Snapshot-Pflicht (draft→sent) | beide | document-chain.test.ts, document-flow-e2e.test.ts |
| 4 | Statuswechsel mit Edit-Sperren (sent = locked) | beide | document-versioning.test.ts, document-flow-e2e.test.ts |
| 5 | Material Change → neue Revision statt In-Place-Edit | beide | document-versioning.test.ts |
| 6 | Nicht-materiale Änderung → In-Place nur wenn draft | beide | document-versioning.test.ts |
| 7 | Delivery-Kontext valide/invalid | beide | document-delivery.test.ts |
| 8 | Current Revision korrekt markiert | beide | document-versioning.test.ts |
| 9 | Legacy-Dokumente ohne Snapshot/Revision | beide | document-flow-e2e.test.ts |
| 10 | Provenance Summary konsistent | beide | document-provenance.test.ts |

## Testschichten

- **Unit:** Einzelne Library-Funktionen (defaults, effective-context, snapshot, chain, versioning, delivery, provenance)
- **Integration:** Zusammengesetzte Decision-Flows zwischen Libraries (document-flow-e2e.test.ts)
- **Smoke:** Reproduzierbare Szenarien mit deterministischen Fixtures

## Edge Cases

| Case | Erwartetes Verhalten |
|------|---------------------|
| Dokument ohne legal_entity_id | Fallback auf "none", Warning |
| Dokument ohne company_snapshot nach Versand | Legacy-Warning |
| revision_number = 0 oder fehlend | Behandlung als Revision 1 |
| Delivery ohne Template | Warning, aber valide |
| Provenance für draft-Dokument | Kein Snapshot, live Render-Mode |
