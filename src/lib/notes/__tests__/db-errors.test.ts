import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mapNotesDbError, NOTES_RETRYABLE_SQLSTATES } from "@/lib/notes/db-errors";

/**
 * Extrahiert jede "raise exception 'TEXT'"-Meldung direkt aus einer
 * Migrationsdatei. TEXT ist das rohe Format-Literal (mit "%"-Platzhaltern,
 * falls vorhanden) -- fuer die Mapper-Pruefung reicht das, weil jede Regel
 * in mapNotesDbError() auf einem festen Teilstring ohne "%" prueft; der zur
 * Laufzeit eingesetzte Wert veraendert den umgebenden Text nicht.
 */
function extractRaiseExceptionMessages(sql: string): string[] {
  const messages: string[] = [];
  const re = /raise exception\s+'((?:''|[^'])*)'/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(sql)) !== null) {
    messages.push(match[1].replace(/''/g, "'"));
  }
  return messages;
}

function migrationText(filename: string): string {
  return readFileSync(join(process.cwd(), "database/migrations_archive", filename), "utf8");
}

/**
 * Meldungen, die das Notizen-Modul (Ordner-Server-Aktionen aus Task 8 plus
 * die RPC-Funktionen aus 20260801100300) NICHT ausloesen kann und die
 * mapNotesDbError() deshalb bewusst nicht abbildet. Jeder Eintrag braucht
 * einen Grund als Kommentar -- eine neue, hier unerwartet auftauchende
 * Meldung MUSS dieser Liste bewusst hinzugefuegt (oder besser: im Mapper
 * abgedeckt) werden, damit der Test unten sie nicht als Regression meldet.
 */
const NOT_REACHABLE_BY_NOTES_MODULE: string[] = [
  // notes.ensure_rescue_folder ist eine interne, nicht oeffentlich
  // aufrufbare Hilfsfunktion (nur per SECURITY DEFINER aus
  // notes.rescue_foreign_content_before_folder_delete heraus benutzt, deren
  // Trigger nur bei einem ECHTEN DELETE feuert -- das Notizen-Modul loescht
  // ausschliesslich weich ueber deleted_at). Kein Aufrufer-Code, auch nicht
  // in kuenftigen Tasks, ruft diese Funktion direkt auf.
  "notes: notes.ensure_rescue_folder ist keine oeffentlich aufrufbare Funktion",
  "notes: Auffangordner nur fuer ein Profil desselben Mandanten",
];

const CORE_MIGRATION = "20260801100000_notes_core.sql";
const RLS_MIGRATION = "20260801100100_notes_rls.sql";
const RPC_MIGRATION = "20260801100300_notes_folder_delete_restore_rpc.sql";
const NOTE_ACTIONS_MIGRATION = "20260801100400_notes_note_delete_cascade_marker.sql";
const TRASH_MARKER_GUARD_MIGRATION = "20260801100500_notes_trash_marker_transition_guard.sql";
const TRASH_MARKER_DIRECTIONAL_GUARD_MIGRATION =
  "20260801100600_notes_trash_marker_directional_guard.sql";
const TRASH_CONTENT_READONLY_GUARD_MIGRATION =
  "20260801100800_notes_trash_content_readonly_guard.sql";

describe("mapNotesDbError: Abdeckung gegen die echten Migrationstexte", () => {
  const allMessages = [
    ...extractRaiseExceptionMessages(migrationText(CORE_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(RLS_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(RPC_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(NOTE_ACTIONS_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(TRASH_MARKER_GUARD_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(TRASH_MARKER_DIRECTIONAL_GUARD_MIGRATION)),
    ...extractRaiseExceptionMessages(migrationText(TRASH_CONTENT_READONLY_GUARD_MIGRATION)),
  ];

  it("hat ueberhaupt Meldungen aus den Migrationen extrahiert (Regex-Selbsttest)", () => {
    // Schuetzt gegen eine kaputte Extraktion, die still 0 Treffer liefert
    // und den Test darunter wortlos wirkungslos machen wuerde.
    expect(allMessages.length).toBeGreaterThan(15);
  });

  it("bildet jede erreichbare Migrationsmeldung auf einen Schluessel ab, der nicht der Rohtext ist", () => {
    const unmapped: string[] = [];
    for (const message of allMessages) {
      if (NOT_REACHABLE_BY_NOTES_MODULE.includes(message)) continue;
      const mapped = mapNotesDbError({ message });
      if (mapped === message) {
        unmapped.push(message);
      }
    }
    expect(unmapped, `Unabgebildete Meldungen (Rohtext faellt durch):\n${unmapped.join("\n")}`).toEqual(
      [],
    );
  });

  it("fuehrt keine veralteten Allowlist-Eintraege mit -- jeder muss noch real in den Migrationen vorkommen", () => {
    const stale = NOT_REACHABLE_BY_NOTES_MODULE.filter((entry) => !allMessages.includes(entry));
    expect(stale, `Allowlist-Eintraege ohne Entsprechung in den Migrationen:\n${stale.join("\n")}`).toEqual(
      [],
    );
  });

  it("die Allowlist deckt keine Meldung ab, die der Mapper eigentlich schon abbildet (sonst waere sie ueberfluessig)", () => {
    const redundant = NOT_REACHABLE_BY_NOTES_MODULE.filter((entry) => mapNotesDbError({ message: entry }) !== entry);
    expect(redundant, `Ueberfluessige Allowlist-Eintraege (bereits abgebildet):\n${redundant.join("\n")}`).toEqual(
      [],
    );
  });
});

describe("mapNotesDbError: der Ordner/Notiz-Beinahe-Fehltreffer aus dem Review", () => {
  // Der Review-Befund, der diese Datei ausgeloest hat: die Ordner- und die
  // Notiz-Variante derselben Verschiebe-Meldung unterscheiden sich nur in
  // der Wortstellung ("... erfordert Schreibrecht" vs. "... einer Notiz
  // erfordert Schreibrecht"). Eine Regel, die nur eine der beiden kennt,
  // faengt die andere nicht ab. Beide muessen auf EIGENE, unterschiedliche
  // Schluessel abgebildet werden.
  it("Ordner-Variante -> move_target_forbidden", () => {
    expect(
      mapNotesDbError({ message: "notes: Zielordner beim Verschieben erfordert Schreibrecht" }),
    ).toBe("move_target_forbidden");
  });

  it("Notiz-Variante -> note_move_target_forbidden (NICHT move_target_forbidden)", () => {
    const mapped = mapNotesDbError({
      message: "notes: Zielordner beim Verschieben einer Notiz erfordert Schreibrecht",
    });
    expect(mapped).toBe("note_move_target_forbidden");
    expect(mapped).not.toBe("move_target_forbidden");
  });

  it("dieselbe Unterscheidung gilt fuer die Verschiebe-Autoritaet (Ordner vs. Notiz)", () => {
    expect(
      mapNotesDbError({
        message: "notes: Ordner darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben werden",
      }),
    ).toBe("move_forbidden");
    expect(
      mapNotesDbError({
        message:
          "notes: Notiz darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben oder in der Freigaben-Vererbung umgeschaltet werden",
      }),
    ).toBe("note_move_forbidden");
  });
});

describe("mapNotesDbError: Anhang-Identitaets-Trigger (Task 10, jetzt erreichbar)", () => {
  // Bis Task 10 konnte kein Modulcode notes.note_attachments ueberhaupt
  // beschreiben, die Meldung stand deshalb auf der Nicht-erreichbar-
  // Allowlist oben. uploadNoteAttachment/deleteNoteAttachment schreiben jetzt
  // wirklich auf diese Tabelle -- die Meldung braucht eine eigene Regel,
  // nicht das generische "immutable_field"-Muster (wortlich andere
  // Formulierung als die tenant_id-/id-Varianten desselben Triggers).
  it("bildet die note_id-Variante auf attachment_move_forbidden ab", () => {
    const mapped = mapNotesDbError({
      message:
        "notes: ein Anhang kann nicht auf eine andere Notiz umgehaengt werden -- an der Zielnotiz neu anhaengen und hier loeschen",
    });
    expect(mapped).toBe("attachment_move_forbidden");
    expect(mapped).not.toBe(
      "notes: ein Anhang kann nicht auf eine andere Notiz umgehaengt werden -- an der Zielnotiz neu anhaengen und hier loeschen",
    );
  });

  it("die tenant_id-/id-Varianten desselben Triggers bleiben ueber das generische immutable_field-Muster abgedeckt", () => {
    expect(mapNotesDbError({ message: "notes: tenant_id eines Anhangs ist unveraenderlich" })).toBe(
      "immutable_field",
    );
    expect(mapNotesDbError({ message: "notes: id eines Anhangs ist unveraenderlich" })).toBe(
      "immutable_field",
    );
  });
});

describe("mapNotesDbError: Inhalt einer papierkorbierten Notiz ist schreibgeschuetzt (Task 13)", () => {
  it("bildet die Meldung des neuen Trash-Inhalts-Triggers auf note_trashed_readonly ab", () => {
    expect(
      mapNotesDbError({
        message:
          "notes: der Inhalt einer Notiz im Papierkorb ist schreibgeschuetzt -- zuerst wiederherstellen, dann bearbeiten",
      }),
    ).toBe("note_trashed_readonly");
  });
});

describe("mapNotesDbError: SQLSTATE-basierte Faelle und Fallback", () => {
  it("ordnet Deadlock (40P01) und Serialisierungsfehler (40001) auf conflict_retry ab", () => {
    expect(NOTES_RETRYABLE_SQLSTATES.has("40P01")).toBe(true);
    expect(NOTES_RETRYABLE_SQLSTATES.has("40001")).toBe(true);
    expect(mapNotesDbError({ message: "deadlock detected", code: "40P01" })).toBe("conflict_retry");
    expect(mapNotesDbError({ message: "could not serialize access", code: "40001" })).toBe(
      "conflict_retry",
    );
  });

  it("ordnet eine RLS-Ablehnung (42501) auf forbidden ab, unabhaengig vom (englischen) Text", () => {
    expect(
      mapNotesDbError({
        message: 'new row violates row-level security policy for table "folders"',
        code: "42501",
      }),
    ).toBe("forbidden");
  });

  it("laesst einen unbekannten Fehler unveraendert durch (Repo-Konvention statt Verschlucken)", () => {
    const message = "irgendein voellig neuer, nicht abgebildeter Fehler";
    expect(mapNotesDbError({ message })).toBe(message);
  });
});
