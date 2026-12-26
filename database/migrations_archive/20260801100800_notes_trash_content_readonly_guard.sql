-- Notizen-Modul: Inhalt einer Notiz im Papierkorb ist schreibgeschuetzt
-- File: 20260801100800_notes_trash_content_readonly_guard.sql
--
-- Hinweis zur Versionsnummer: urspruenglich als 20260801100700 angelegt,
-- aber 20260801100700 war bereits durch
-- 20260801100700_notes_note_attachments_mime_type_check.sql belegt (Fix aus
-- einer frueheren Aufgabe) -- die Migrationsverfolgung
-- (supabase_migrations.schema_migrations) schluesselt ausschliesslich ueber
-- die Versionsnummer, nicht den vollen Dateinamen. Mit der doppelten Nummer
-- haette der Installer diese Datei als "bereits angewendet" uebersprungen,
-- ohne je ihren SQL-Rumpf auszufuehren -- beim ersten Testlauf tatsaechlich
-- so aufgetreten (`npm run db:push` meldete Erfolg, der Trigger existierte
-- danach aber nicht in der Datenbank). Umbenannt auf die naechste freie
-- Nummer, 20260801100800.
--
-- Task 13 (Papierkorb und Versionen in der Oberflaeche) baut die erste
-- Funktion, die deleted_at tatsaechlich AUSWERTET, statt es nur zu SETZEN
-- (Task 9) oder bei einer Ordner-Kaskade zu respektieren (Task 8/9). Der
-- Uebergabebericht zu dieser Aufgabe hielt ausdruecklich fest: KEINE
-- Berechtigungsfunktion des Moduls prueft deleted_at -- eine papierkorbierte
-- Notiz bleibt ueber die normalen Pfade weiterhin lesbar UND SCHREIBBAR. Die
-- Oberflaeche (Task 13, NotesClient.tsx) bietet Bearbeiten fuer eine
-- papierkorbierte Notiz nicht mehr an (canWrite wird dort auf false gesetzt,
-- sobald deleted_at gesetzt ist) -- diese Migration schliesst die
-- verbleibende Luecke zusaetzlich auf Datenbankebene: ein direkter Aufruf
-- von saveNoteUpdate()/restoreNoteVersion() (oder ein kuenftiger Aufrufer,
-- der die Oberflaeche umgeht) kann den INHALT einer papierkorbierten Notiz
-- trotzdem nicht mehr veraendern. Entscheidung des Umsetzers: die Oberflaeche
-- allein waere in diesem Modul die Ausnahme gewesen -- jede andere
-- Autoritaetsfrage (Eigentum, Freigaben, Ordner-Bereich, Anhang-Grenzen)
-- wird ausschliesslich in der Datenbank entschieden, die Oberflaeche zeigt
-- nur das Ergebnis. Ein rein oberflaechenseitiger Schutz waere ein
-- Bruch mit diesem Muster und ein durch einen direkten Server-Action-Aufruf
-- umgehbares Versprechen gewesen.
--
-- Abgrenzung zu den bestehenden Triggern:
--   * guard_note_identity_columns (20260801100100) entscheidet, WER
--     deleted_at selbst aendern darf (Eigentuemer/notes.manage) -- diese
--     Migration aendert daran nichts.
--   * guard_note_trash_cascade_marker (20260801100400/500/600) schuetzt
--     ausschliesslich trashed_by_folder_cascade.
--   * Diese Migration ist die erste, die INHALTSSPALTEN (title,
--     content_html, content_text, ydoc_state, tags) sperrt, WAEHREND die
--     Zeile beim Update-Beginn bereits papierkorbiert war.
--
-- Ein gleichzeitiges Wiederherstellen (deleted_at wechselt in DEMSELBEN
-- Aufruf auf NULL) bleibt bewusst UNBERUECKSICHTIGT -- die Sperre greift
-- schon dann, wenn die Zeile VOR dem Update papierkorbiert war (old.deleted_at
-- is not null), unabhaengig davon, was new.deleted_at ist. Wiederherstellen
-- und Inhalt aendern sind im heutigen Modul ohnehin zwei getrennte Aufrufe
-- (restoreNote/restore_folder_subtree aendern nie Inhaltsspalten); eine
-- kuenftige Erweiterung, die beides in einem Schritt wollte, muesste bewusst
-- zuerst wiederherstellen, dann bearbeiten -- das entspricht dem
-- Design-Dokument ("nicht destruktiv", klare Reihenfolge) ohnehin besser als
-- ein stillschweigendes "Wiederherstellen mit geaendertem Inhalt".
--
-- Gleicher Bypass wie alle uebrigen Identitaets-/Schutz-Trigger dieses
-- Moduls: current_setting('notes.allow_identity_change', true) = 'on' und
-- auth.uid() is null (Migrationen/Seeds/Wartung), plus der zeilenbezogene
-- interne Wartungsmodus (notes.is_internal_maintenance) fuer
-- rescue_foreign_content_before_folder_delete -- dieser aendert aktuell nur
-- folder_id/deleted_at, nicht die hier geschuetzten Spalten, der Bypass ist
-- dennoch ergaenzt, um mit dem etablierten Muster konsistent zu bleiben und
-- eine kuenftige Erweiterung der Rettungsmechanik nicht stillschweigend zu
-- blockieren.
--
-- Restrisiko (bewusst nicht geschlossen, siehe Task-13-Bericht): der Trigger
-- sperrt nur die Inhaltsspalten dieser Tabelle (notes.notes). Anhaenge einer
-- papierkorbierten Notiz bleiben ueber die bestehenden Policies weiterhin
-- hochladbar/loeschbar (notes_note_attachments_insert/-update/-delete
-- pruefen effective_permission bzw. can_delete_note_content, nicht
-- deleted_at) -- die Oberflaeche bietet dafuer ohnehin keinen Weg mehr an
-- (der Anhang-Knopf haengt am selben canWrite wie der Editor), ein direkter
-- Aufruf bliebe aber moeglich. Das zu schliessen wuerde uploadNoteAttachment
-- noetigen, vorab zu lesen, ob die Notiz papierkorbiert ist, und sprengt den
-- Rahmen dieser Aufgabe -- bewusst nicht mitgemacht.
--
-- Idempotent.

begin;

create or replace function notes.guard_note_trash_content_readonly()
returns trigger
language plpgsql
as $$
begin
  -- Gleicher, einzig sanktionierter Bypass wie die uebrigen Schutz-Trigger
  -- dieses Moduls (siehe notes.guard_note_identity_columns, 20260801100100).
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if notes.is_internal_maintenance(new.id) then
    return new;
  end if;

  -- old.deleted_at is not null: die Zeile lag VOR diesem Update bereits im
  -- Papierkorb. Ob new.deleted_at diesen Aufruf gleichzeitig wieder auf NULL
  -- setzt, spielt bewusst keine Rolle (siehe Migrationskommentar oben).
  if old.deleted_at is not null then
    raise exception 'notes: der Inhalt einer Notiz im Papierkorb ist schreibgeschuetzt -- zuerst wiederherstellen, dann bearbeiten';
  end if;

  return new;
end;
$$;

comment on function notes.guard_note_trash_content_readonly() is
  'Sperrt Inhaltsspalten (title/content_html/content_text/ydoc_state/tags) einer Notiz, solange sie beim Update-Beginn bereits papierkorbiert war (Task 13) -- Wiederherstellen bleibt unabhaengig davon jederzeit moeglich.';

drop trigger if exists guard_notes_notes_trash_content on notes.notes;
create trigger guard_notes_notes_trash_content
before update on notes.notes
for each row
when (
  old.deleted_at is not null
  and (
    old.title is distinct from new.title
    or old.content_html is distinct from new.content_html
    or old.content_text is distinct from new.content_text
    or old.ydoc_state is distinct from new.ydoc_state
    or old.tags is distinct from new.tags
  )
)
execute function notes.guard_note_trash_content_readonly();

-- Neu angelegte Funktion bekommt ohne diesen Schritt automatisch EXECUTE fuer
-- PUBLIC (Postgres-Standardrecht) -- eine Trigger-Funktion braucht dafuer
-- kein eigenes EXECUTE-Recht (gleicher Grund wie 20260801100400).
revoke all on function notes.guard_note_trash_content_readonly() from public, authenticated;

commit;
