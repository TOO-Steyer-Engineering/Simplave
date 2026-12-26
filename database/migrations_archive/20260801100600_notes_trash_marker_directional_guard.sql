-- Notizen-Modul: Marker-Schutz gerichtet statt symmetrisch machen
-- File: 20260801100600_notes_trash_marker_directional_guard.sql
--
-- Fix-Runde 2 (Review von Task 9 Fix-Runde 1), Regression: die in
-- 20260801100500 verschaerfte Bedingung verlangte einen echten
-- NULL-Uebergang von deleted_at fuer JEDE Aenderung von
-- trashed_by_folder_cascade -- in beide Richtungen gleich streng
-- (symmetrisch). Das bricht deleteNote() (Task 9) auf einer bereits durch
-- eine Ordner-Kaskade in den Papierkorb gelegten Notiz: diese Aktion setzt
-- bewusst einen FRISCHEN deleted_at-Zeitstempel (nicht-NULL -> nicht-NULL,
-- kein Grenzuebergang) UND stellt trashed_by_folder_cascade auf false --
-- genau die Umklassifizierung "durch Kaskade im Papierkorb" zu "eigenstaendig
-- entsorgt". Der symmetrische Trigger aus 20260801100500 lehnte das ab.
--
-- Die beiden Richtungen sind aber NICHT gleich gefaehrlich:
--
--   true -> false (Verengung): eine kaskadiert entsorgte Notiz wird als
--     eigenstaendig entsorgt umklassifiziert. Das bedeutet nur, dass eine
--     kuenftige Ordner-Wiederherstellung diese Notiz NICHT MEHR zurueckholt
--     -- sie bleibt im Papierkorb, bis ihr Eigentuemer sie bewusst
--     wiederherstellt. Niemand gewinnt Zugriff, nichts wird auferweckt.
--     Das ist genau das, was deleteNote() tun muss, und deshalb bei JEDER
--     tatsaechlichen deleted_at-Aenderung erlaubt -- auch ohne
--     NULL-Uebergang.
--
--   false -> true (Verbreiterung): eine eigenstaendig entsorgte Notiz wird
--     als kaskadiert entsorgt umetikettiert. Das macht eine Notiz, die
--     jemand bewusst weggeworfen hat, ploetzlich fuer die naechste
--     Ordner-Wiederherstellung "wiederauferstehungsfaehig" -- genau das
--     Szenario, gegen das der Marker ueberhaupt eingefuehrt wurde (Task 9,
--     20260801100400). Das bleibt nur bei einem ECHTEN NULL-Uebergang
--     erlaubt (deleted_at wechselt von NULL auf einen Wert) -- also
--     ausschliesslich dem Weg, den notes.delete_folder_subtree beim
--     Eintragen einer bisher LEBENDEN Notiz in den Papierkorb geht.
--
-- Weiterhin abgelehnt, unabhaengig von der Richtung: eine isolierte
-- Markeraenderung, bei der sich deleted_at ueberhaupt nicht aendert --
-- dafuer gibt es keinen legitimen Aufrufer, in keine Richtung.
--
-- 20260801100400 und 20260801100500 sind bereits angewendet/committet und
-- gelten laut Auftrag als abgeschlossen -- diese Datei redefiniert die
-- Trigger-FUNKTION erneut per CREATE OR REPLACE FUNCTION (Signatur/
-- Eigentuemer unveraendert, keine GRANT-Aenderung noetig: die Funktion hatte
-- nie EXECUTE fuer PUBLIC/authenticated, siehe 20260801100400). Der
-- bestehende Trigger guard_notes_notes_trash_marker zeigt bereits auf diesen
-- Funktionsnamen und muss nicht neu angelegt werden.
--
-- Idempotent.

begin;

create or replace function notes.guard_note_trash_cascade_marker()
returns trigger
language plpgsql
as $$
begin
  -- Gleicher, einzig sanktionierter Bypass wie die uebrigen Identitaets-
  -- Trigger dieses Moduls (siehe notes.guard_note_identity_columns,
  -- 20260801100100) -- ausschliesslich fuer Migrationen/Seeds/service-role-
  -- Wartung ohne request-gebundenes auth.uid().
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.trashed_by_folder_cascade is distinct from old.trashed_by_folder_cascade then
    if new.deleted_at is not distinct from old.deleted_at then
      -- Isolierte Aenderung: deleted_at bleibt komplett unveraendert. Dafuer
      -- gibt es keinen legitimen Aufrufer, in keine Richtung -- weder
      -- deleteNote/restoreNote noch die beiden Ordner-Kaskade-RPCs aendern
      -- den Marker je, ohne gleichzeitig deleted_at tatsaechlich zu setzen.
      raise exception 'notes: trashed_by_folder_cascade wird ausschliesslich gemeinsam mit einer tatsaechlichen Aenderung von deleted_at gepflegt und darf nicht isoliert gesetzt werden';
    elsif new.trashed_by_folder_cascade then
      -- Verbreiterung (false -> true): nur beim ECHTEN Eintreten in den
      -- Papierkorb (NULL -> Wert). Das ist die gefaehrliche Richtung -- sie
      -- macht eine Notiz kaskadefaehig -- deshalb weiterhin strikt.
      if not (old.deleted_at is null and new.deleted_at is not null) then
        raise exception 'notes: trashed_by_folder_cascade wird ausschliesslich beim tatsaechlichen Eintragen einer bisher aktiven Notiz in den Papierkorb (deleted_at von NULL auf einen Wert) auf true gesetzt -- eine bereits geloeschte Notiz kann nicht nachtraeglich kaskadefaehig gemacht werden';
      end if;
    end if;
    -- true -> false (Verengung) mit tatsaechlich geaenderem deleted_at:
    -- immer erlaubt, ohne weitere Bedingung -- siehe Migrationskommentar
    -- oben. Kein "else"-Zweig noetig, es gibt nichts abzulehnen.
  end if;

  return new;
end;
$$;

comment on function notes.guard_note_trash_cascade_marker() is
  'Schuetzt notes.notes.trashed_by_folder_cascade gerichtet (Task 9, Fix-Runde 2): true -> false (Verengung) ist bei jeder tatsaechlichen deleted_at-Aenderung erlaubt (deleteNote auf einer kaskadiert entsorgten Notiz braucht genau das); false -> true (Verbreiterung) verlangt weiterhin einen echten NULL-Uebergang von deleted_at (nur notes.delete_folder_subtree beim Eintragen einer bisher aktiven Notiz). Eine isolierte Markeraenderung ohne jede deleted_at-Aenderung bleibt in beide Richtungen abgelehnt.';

-- Keine GRANT/REVOKE-Aenderung noetig: die Funktion hatte in 20260801100400
-- bereits weder PUBLIC- noch authenticated-EXECUTE, und CREATE OR REPLACE
-- FUNCTION aendert an vorhandenen ACL-Eintraegen ohnehin nichts.

commit;
