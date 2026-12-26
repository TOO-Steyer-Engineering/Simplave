-- Notizen-Modul: Marker-Schutz auf echten Papierkorb-Uebergang verschaerfen
-- File: 20260801100500_notes_trash_marker_transition_guard.sql
--
-- Fix-Runde 1 (Review von Task 9), Opportunistic-Befund: der urspruengliche
-- Schutz-Trigger notes.guard_note_trash_cascade_marker() (Migration
-- 20260801100400_notes_note_delete_cascade_marker.sql) verlangte nur, dass
-- sich deleted_at IRGENDWIE aendert, wenn sich trashed_by_folder_cascade
-- aendert -- nicht, dass deleted_at tatsaechlich die Papierkorb-Grenze
-- ueberquert (NULL -> Wert oder Wert -> NULL). Wer bereits Loesch-/
-- Wiederherstell-Autoritaet ueber eine Notiz besitzt (kein neues Recht, keine
-- Rechteausweitung -- das ist dieselbe Autoritaet, die notes_notes_identity
-- ohnehin fuer jede deleted_at-Aenderung verlangt), konnte den Marker damit
-- umschalten, indem er deleted_at lediglich auf einen NEUEN, weiterhin
-- NICHT-NULL-Zeitstempel "auffrischte", ohne die Notiz je tatsaechlich
-- wiederherzustellen. Die Migrationskommentare von 20260801100400
-- behaupteten damit eine engere Garantie ("nur zusammen mit deleted_at
-- aenderbar"), als der Trigger tatsaechlich durchsetzte.
--
-- 20260801100400 ist bereits angewendet und committet und gilt laut Auftrag
-- als abgeschlossen -- diese Datei redefiniert die Trigger-FUNKTION per
-- CREATE OR REPLACE FUNCTION (Signatur/Eigentuemer unveraendert, Postgres
-- behaelt bestehende GRANTs bei; die Funktion hatte ohnehin keine, siehe
-- unten), statt die Vorlage anzufassen. Der bestehende Trigger
-- guard_notes_notes_trash_marker zeigt bereits auf diesen Funktionsnamen und
-- muss nicht neu angelegt werden.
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

  -- Verschaerfte Bedingung: der Marker darf sich nur aendern, wenn
  -- deleted_at tatsaechlich die NULL-Grenze ueberquert -- also ein echter
  -- Uebergang "aktiv -> Papierkorb" (NULL -> Wert) oder "Papierkorb -> aktiv"
  -- (Wert -> NULL) stattfindet. Ein blosses Aendern des Zeitstempels bei
  -- gleichbleibendem NULL-Status (z. B. ein bereits geloeschtes Notiz-Objekt
  -- erneut mit einem neuen deleted_at versehen) reicht nicht mehr aus, den
  -- Marker mitzuschalten. (old.deleted_at is null) = (new.deleted_at is
  -- null) ist genau dann wahr, wenn KEIN echter Uebergang stattgefunden hat
  -- (beide null oder beide nicht-null) -- in diesem Fall ist eine
  -- Markeraenderung nie legitim.
  if new.trashed_by_folder_cascade is distinct from old.trashed_by_folder_cascade
     and (old.deleted_at is null) = (new.deleted_at is null) then
    raise exception 'notes: trashed_by_folder_cascade wird ausschliesslich bei einem echten Papierkorb-Uebergang gepflegt (deleted_at muss von NULL auf einen Wert oder von einem Wert auf NULL wechseln) und darf nicht unabhaengig davon gesetzt werden';
  end if;

  return new;
end;
$$;

comment on function notes.guard_note_trash_cascade_marker() is
  'Schuetzt notes.notes.trashed_by_folder_cascade: aenderbar nur im selben Schritt, in dem deleted_at tatsaechlich die NULL-Grenze ueberquert (echter Papierkorb-Uebergang), nicht bei einer blossen Zeitstempel-Auffrischung bei gleichbleibendem NULL-Status (Task 9, Fix-Runde 1, verschaerft gegenueber 20260801100400).';

-- Keine GRANT/REVOKE-Aenderung noetig: die Funktion hatte in 20260801100400
-- bereits weder PUBLIC- noch authenticated-EXECUTE (nur als Trigger
-- benutzt), und CREATE OR REPLACE FUNCTION aendert an vorhandenen ACL-
-- Eintraegen ohnehin nichts.

commit;
