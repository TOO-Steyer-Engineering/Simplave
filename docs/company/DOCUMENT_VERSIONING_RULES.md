# Document Versioning Rules (D20)

**Version:** 2026-03-08

## Grundregel

Finalisierte oder versendete Dokumente dürfen nicht still überschrieben werden.
Änderungen an abgeschlossenen Dokumenten erfordern eine explizite neue Revision.

## In-Place Edit vs. Neue Revision

| Dokumenttyp | Status | In-Place Edit | Neue Revision |
|-------------|--------|---------------|---------------|
| Quote | draft | ✅ Erlaubt | Nicht nötig |
| Quote | sent / accepted / rejected | ❌ | ✅ Erforderlich für materielle Änderungen |
| Invoice | draft | ✅ Erlaubt | Nicht nötig |
| Invoice | sent / paid / void | ❌ | ✅ Erforderlich |
| Credit Note | draft | ✅ Erlaubt | Nicht nötig |
| Credit Note | sent / finalized / void | ❌ | ✅ Erforderlich |

## Materielle vs. nicht-materielle Änderungen

**Materielle Änderungen** (erfordern neue Revision):
- Positionen (Menge, Preis, Beschreibung)
- Summen / Steuern
- Rechtsträger
- Zahlungsbedingungen

**Nicht-materielle Änderungen** (kein Revisionspfad nötig):
- Interne Notizen
- Tags / Labels
- Interne Referenzen

## Datenmodell

Felder auf den bestehenden Dokumenttabellen:
- `revision_number` (integer, default 1) – aktuelle Revisionsnummer
- `parent_document_id` (uuid, nullable) – Verweis auf Vorgänger-Revision
- `is_current_revision` (boolean, default true) – markiert die aktive Version

## Snapshot- und Provenance-Kompatibilität

- Jede Revision erhält ihren eigenen Snapshot bei Finalisierung
- Provenance-Daten beziehen sich immer auf die spezifische Revision
- Ältere Revisionen bleiben als historische Referenz erhalten

## Legacy-Verhalten

- Bestehende Dokumente ohne `revision_number` gelten als Revision 1
- Keine Massenmigration – Legacy-Dokumente werden on-read als Revision 1 behandelt
- `parent_document_id = NULL` und `is_current_revision = true` für Legacy-Fälle
