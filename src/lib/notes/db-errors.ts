/**
 * Gemeinsame Abbildung der deutschen Datenbank-Fehler des Notizen-Moduls
 * (Identitaets-Trigger und Zyklus-Check aus
 * database/migrations_archive/20260801100000_notes_core.sql und
 * database/migrations_archive/20260801100100_notes_rls.sql) auf stabile,
 * uebersetzbare Fehlerschluessel.
 *
 * Eingefuehrt in Task 8, Fix-Runde 1 (Important 2): eine pro Aktionsdatei
 * duplizierte Substring-Pruefung ist brittle -- die Ordner- und die
 * Notiz-Variante derselben Meldung unterscheiden sich oft nur in der
 * Wortstellung ("Zielordner beim Verschieben erfordert Schreibrecht" vs.
 * "Zielordner beim Verschieben EINER NOTIZ erfordert Schreibrecht"), und eine
 * Regel, die nur die eine kennt, faengt die andere nicht ab -- degradiert
 * dann lautlos zu unuebersetztem Rohtext in der Oberflaeche. Dieses Modul
 * deckt beide Varianten (Ordner UND Notiz) an einer Stelle ab, damit
 * kuenftige Aufrufer (Task 9: Notiz-Aktionen, Task 10: Anhaenge, Task 13:
 * Papierkorb) dieselbe Abbildung wiederverwenden statt sie erneut zu
 * duplizieren. `src/lib/notes/__tests__/db-errors.test.ts` extrahiert jede
 * "raise exception"-Meldung direkt aus den Migrationen und prueft die
 * Abdeckung mechanisch, damit eine umformulierte Meldung den Test bricht,
 * statt sich unbemerkt durchzuschleichen.
 *
 * Die Datenbank bleibt die Autoritaet dafuer, OB etwas erlaubt ist -- diese
 * Funktion uebersetzt nur die Ablehnung in etwas, das die Oberflaeche
 * anzeigen kann.
 */

/**
 * Postgres-SQLSTATEs fuer Serialisierungs-/Deadlock-Konflikte: der
 * Zyklus-Check in notes.sync_folder_ancestors (Task 1, `select ... for
 * update` auf den Elternordner) sperrt die Elternordner-Zeile. Zwei
 * gleichzeitige, gegenlaeufige Verschiebungen koennen sich dadurch entweder
 * real blockieren (echter PostgreSQL-Deadlock, 40P01) oder an einem
 * Serialisierungsfehler scheitern (40001). Beides ist ein voruebergehender
 * Konflikt, kein Berechtigungsproblem -- die Oberflaeche soll es erneut
 * versuchen koennen.
 */
export const NOTES_RETRYABLE_SQLSTATES = new Set(["40P01", "40001"]);

type NotesDbErrorRule = {
  /** Stabiler, uebersetzbarer Schluessel fuer die Oberflaeche. */
  key: string;
  /** Fester deutscher Teilstring aus dem jeweiligen "raise exception". */
  test: (message: string) => boolean;
};

/**
 * Eine Liste statt einer if/else-Kette: jede Regel prueft eine eigene,
 * disjunkte Wortgruppe (siehe Test), Reihenfolge ist deshalb unerheblich.
 * Ordner- und Notiz-Variante derselben Regel stehen bewusst als ZWEI
 * separate Eintraege nebeneinander, nicht als eine gemeinsame mit
 * Wildcard -- genau das war die Luecke, die der Review in Fix-Runde 1
 * gefunden hat.
 */
const NOTES_DB_ERROR_RULES: NotesDbErrorRule[] = [
  // Zyklus- und Struktur-Pruefungen (notes.sync_folder_ancestors, Task 1).
  { key: "cycle", test: (m) => m.includes("in sich selbst") },
  {
    key: "scope_mismatch",
    test: (m) => m.includes("Bereich des Ordners muss dem Elternordner entsprechen"),
  },
  { key: "parent_not_found", test: (m) => m.includes("Elternordner") && m.includes("existiert nicht") },

  // Papierkorb-Autoritaet (deleted_at) -- Ordner- und Notiz-Wortlaut teilen
  // sich zufaellig denselben Kernsatz, deshalb genuegt hier eine Regel.
  {
    key: "delete_forbidden",
    test: (m) => m.includes("in den Papierkorb legen oder daraus zurueckholen darf nur"),
  },

  // Verschiebe-Autoritaet -- Ordner-Variante.
  {
    key: "move_forbidden",
    test: (m) => m.includes("Ordner darf nur vom Eigentuemer oder per notes.manage"),
  },
  {
    key: "move_target_forbidden",
    test: (m) => m.includes("Zielordner beim Verschieben erfordert Schreibrecht"),
  },
  {
    key: "move_same_step",
    test: (m) => m.includes("Bereichswechsel und Verschieben duerfen nicht im selben Schritt"),
  },
  {
    key: "move_target_not_company",
    test: (m) =>
      m.includes("per notes.manage darf nur innerhalb des Unternehmensbereichs verschoben werden"),
  },

  // Verschiebe-/Vererbungs-Autoritaet -- Notiz-Variante (eigene Wortstellung,
  // siehe Modulkommentar oben).
  {
    key: "note_move_forbidden",
    test: (m) => m.includes("Notiz darf nur vom Eigentuemer oder per notes.manage"),
  },
  {
    key: "note_move_target_forbidden",
    test: (m) => m.includes("Zielordner beim Verschieben einer Notiz erfordert Schreibrecht"),
  },
  {
    key: "note_move_target_not_company",
    test: (m) =>
      m.includes("per notes.manage darf eine Notiz nur innerhalb des Unternehmensbereichs verschoben werden"),
  },

  // Bereichswechsel-Kaskade (notes.cascade_folder_scope).
  { key: "scope_foreign_content", test: (m) => m.includes("kann nicht auf persoenlich gestellt werden") },
  { key: "scope_owner_missing", test: (m) => m.includes("hat keinen Eigentuemer") },

  // Eigentuemerschaft.
  { key: "owner_required", test: (m) => m.includes("darf seinen Eigentuemer nicht verlieren") },
  { key: "owner_change_forbidden", test: (m) => m.includes("Eigentuemer darf Eigentuemer oder Bereich") },
  { key: "owner_transfer_forbidden", test: (m) => m.includes("darf eine Notiz uebertragen") },

  // Trigger-gepflegte/unveraenderliche Spalten (Identitaets-Trigger,
  // Ordner/Notiz/Anhang gemeinsam -- "ist unveraenderlich" ist der feste
  // Teil aller sechs tenant_id-/id-Meldungen).
  {
    key: "ancestor_ids_readonly",
    test: (m) => m.includes("ancestor_ids wird ausschliesslich von notes.sync_folder_ancestors gepflegt"),
  },
  { key: "immutable_field", test: (m) => m.includes("ist unveraenderlich") },

  // Anhang-Identitaets-Trigger (guard_note_attachment_identity_columns,
  // Migration 20260801100100_notes_rls.sql, Runde 9): note_id auf einem
  // Anhang ist unveraenderlich, aber wortlich anders formuliert als die
  // generischen "ist unveraenderlich"-Meldungen oben (tenant_id/id
  // desselben Triggers) und braucht deshalb eine eigene Regel. Bis Task 10
  // (Anhaenge hochladen/loeschen/ausliefern) konnte kein Modulcode diese
  // Tabelle ueberhaupt beschreiben, die Meldung stand deshalb auf der
  // Nicht-erreichbar-Allowlist in db-errors.test.ts. Task 10 schreibt jetzt
  // per INSERT/DELETE auf notes.note_attachments -- kein eigener Aufruf
  // aendert note_id, aber die Meldung ist ab jetzt eine reale
  // Fehlerantwort, die ein Fehler in kuenftigem Code ausloesen koennte, statt
  // eines rein theoretischen Falls.
  {
    key: "attachment_move_forbidden",
    test: (m) => m.includes("Anhang kann nicht auf eine andere Notiz umgehaengt werden"),
  },

  // Ordner-Kaskade-Marker fuer Notizen (Task 9, Migration
  // 20260801100400_notes_note_delete_cascade_marker.sql; Bedingung
  // zunaechst symmetrisch verschaerft in
  // 20260801100500_notes_trash_marker_transition_guard.sql, dann in
  // 20260801100600_notes_trash_marker_directional_guard.sql gerichtet
  // gemacht -- true -> false [Verengung] ist bei jeder deleted_at-Aenderung
  // erlaubt, false -> true [Verbreiterung] verlangt weiterhin einen echten
  // NULL-Uebergang, eine isolierte Aenderung ohne jede deleted_at-Aenderung
  // bleibt in beide Richtungen abgelehnt). Alle drei Migrationen teilen den
  // stabilen Praefix "trashed_by_folder_cascade wird ausschliesslich" in
  // ihren jeweiligen Meldungen -- eine Regel deckt alle ab.
  {
    key: "note_trash_marker_readonly",
    test: (m) => m.includes("trashed_by_folder_cascade wird ausschliesslich"),
  },

  // Inhalt einer papierkorbierten Notiz ist schreibgeschuetzt (Task 13,
  // Migration 20260801100800_notes_trash_content_readonly_guard.sql). Die
  // Oberflaeche bietet Bearbeiten fuer eine papierkorbierte Notiz gar nicht
  // erst an -- diese Regel faengt trotzdem jeden direkten Aufruf ab, der die
  // Oberflaeche umgeht (z. B. saveNoteUpdate/restoreNoteVersion auf einer
  // bereits geloeschten Notiz).
  {
    key: "note_trashed_readonly",
    test: (m) => m.includes("Inhalt einer Notiz im Papierkorb ist schreibgeschuetzt"),
  },
];

/**
 * Bildet einen Datenbankfehler des Notizen-Moduls auf einen stabilen
 * Fehlerschluessel ab. SQLSTATE-Pruefungen (Deadlock/Serialisierung, RLS)
 * gehen vor Textvergleich, weil sie sprachunabhaengig und zuverlaessiger
 * sind. Unbekannte Fehler fallen auf `error.message` zurueck (Repo-
 * Konvention, siehe z. B. src/app/(main)/dashboard/documents/actions.ts) --
 * so bleibt ein neuer, noch nicht abgebildeter Fehler wenigstens sichtbar
 * statt verschluckt zu werden.
 */
export function mapNotesDbError(error: { message: string; code?: string | null }): string {
  if (error.code && NOTES_RETRYABLE_SQLSTATES.has(error.code)) {
    return "conflict_retry";
  }
  // RLS-Ablehnung auf INSERT/UPDATE: PostgreSQL meldet das mit SQLSTATE
  // 42501, Text auf Englisch ("new row violates row-level security policy
  // ..."), also nicht ueber die deutschen raise-exception-Texte oben
  // abdeckbar.
  if (error.code === "42501") return "forbidden";

  const msg = error.message ?? "";
  for (const rule of NOTES_DB_ERROR_RULES) {
    if (rule.test(msg)) return rule.key;
  }
  return error.message;
}
