-- Notizen-Modul: Inhaltsformat einer Notiz explizit kennzeichnen
-- File: 20260821100000_notes_editor_kind.sql
--
-- Hintergrund: der Notiz-Editor wechselt von TipTap (ProseMirror) auf den
-- BlockSuite-Page-Editor. Beide legen ihren Inhalt in derselben Spalte ab
-- (notes.notes.ydoc_state, Yjs-Binaerzustand) -- aber in ZUEINANDER
-- UNVERTRAEGLICHEN Strukturen:
--
--   * TipTap/y-prosemirror: ein einziges Y.XmlFragment unter dem Namen
--     "default" (siehe NOTES_YDOC_FIELD in src/lib/notes/note-content.ts).
--   * BlockSuite: eine Y.Map "blocks", Block-Id -> Y.Map mit den Schluesseln
--     sys:id / sys:flavour / sys:children / prop:*.
--
-- Aus den Bytes allein laesst sich das zwar unterscheiden (welcher
-- Top-Level-Schluessel belegt ist), aber nur durch Raten am Binaerformat.
-- Diese Spalte macht die Zuordnung ausdruecklich und stabil: jede Zeile sagt
-- selbst, mit welchem Editor ihr Inhalt geschrieben wurde.
--
-- ENTSCHEIDUNG (Auftragsvorgabe): bestehende TipTap-Notizen werden NICHT
-- migriert. Sie bleiben lesbar -- ihr bereits abgeleitetes content_html wird
-- weiter angezeigt --, sind aber nicht mehr bearbeitbar. Eine automatische
-- HTML-nach-Bloecke-Umwandlung waere verlustbehaftet (Tabellen, Aufgaben,
-- eingebettete Bilder) und wurde bewusst nicht beauftragt.
--
-- Warum der Default nach dem Anlegen wechselt:
--   1. `add column ... default 'tiptap'` fuellt ALLE BESTEHENDEN Zeilen mit
--      'tiptap' -- genau richtig, denn jede heute vorhandene Notiz stammt aus
--      dem TipTap-Editor.
--   2. `alter column ... set default 'blocksuite'` gilt erst fuer KUENFTIGE
--      Zeilen. Damit erzeugt auch ein Einfuegepfad, der die Spalte nicht
--      ausdruecklich mitgibt, eine BEARBEITBARE Notiz statt einer sofort
--      eingefrorenen. (createNote/createNoteAndLink setzen den Wert
--      zusaetzlich explizit -- Absicht, nicht Redundanz: der Code soll ohne
--      Blick ins Schema lesbar bleiben.)
--
-- Idempotenz: Schritt 1 ist durch `if not exists` geschuetzt und laeuft bei
-- einem zweiten Durchlauf NICHT erneut -- entscheidend, denn ein
-- nachtraegliches `update ... set editor_kind = 'tiptap'` wuerde inzwischen
-- angelegte BlockSuite-Notizen faelschlich einfrieren. Der Default-Wechsel
-- und die Constraints sind fuer sich genommen wiederholbar.

begin;

-- ─────────────────────────────────────────────────────
-- 1) notes.notes
-- ─────────────────────────────────────────────────────
alter table notes.notes
  add column if not exists editor_kind text not null default 'tiptap';

alter table notes.notes
  alter column editor_kind set default 'blocksuite';

do $$
begin
  if not exists (
    select 1
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'notes'
      and rel.relname = 'notes'
      and con.conname = 'notes_editor_kind_check'
  ) then
    alter table notes.notes
      add constraint notes_editor_kind_check
      check (editor_kind in ('tiptap', 'blocksuite'));
  end if;
end $$;

comment on column notes.notes.editor_kind is
  'Format von ydoc_state: tiptap = y-prosemirror-Fragment "default" (Altbestand, nur lesbar); '
  'blocksuite = BlockSuite-Blockbaum (Y.Map "blocks"). content_html/content_text werden je nach '
  'diesem Wert unterschiedlich abgeleitet.';

-- ─────────────────────────────────────────────────────
-- 2) notes.note_versions
-- ─────────────────────────────────────────────────────
-- Eine Version traegt einen vollstaendigen ydoc_state-Schnappschuss. Ohne das
-- Format daneben waere nach dem Wiederherstellen nicht mehr entscheidbar, wie
-- die zurueckgeschriebenen Bytes zu lesen sind -- restoreNoteVersion schreibt
-- editor_kind deshalb zusammen mit dem Inhalt zurueck.
alter table notes.note_versions
  add column if not exists editor_kind text not null default 'tiptap';

alter table notes.note_versions
  alter column editor_kind set default 'blocksuite';

do $$
begin
  if not exists (
    select 1
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'notes'
      and rel.relname = 'note_versions'
      and con.conname = 'note_versions_editor_kind_check'
  ) then
    alter table notes.note_versions
      add constraint note_versions_editor_kind_check
      check (editor_kind in ('tiptap', 'blocksuite'));
  end if;
end $$;

comment on column notes.note_versions.editor_kind is
  'Format von ydoc_state dieser Version -- wird beim Wiederherstellen nach notes.notes.editor_kind zurueckgeschrieben.';

commit;
