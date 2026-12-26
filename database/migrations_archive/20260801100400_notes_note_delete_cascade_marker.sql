-- Notizen-Modul: eigenstaendiges Notiz-Loeschen + Marker fuer Ordner-Kaskade
-- File: 20260801100400_notes_note_delete_cascade_marker.sql
--
-- Task 9 fuegt server-seitige Notiz-Aktionen hinzu, darunter erstmals ein
-- EIGENSTAENDIGES Loeschen einer einzelnen Notiz (deleteNote). Bisher konnte
-- eine Notiz nur ALS TEIL eines Ordner-Loeschens in den Papierkorb gelangen
-- (notes.delete_folder_subtree, Task 8/20260801100300). restore_folder_subtree
-- holt dort JEDE Notiz mit gesetztem deleted_at im Teilbaum zurueck, ohne zu
-- unterscheiden, WARUM sie im Papierkorb liegt -- das war bisher harmlos, weil
-- es keinen anderen Weg in den Papierkorb gab. Mit deleteNote aendert sich
-- das: eine Person koennte eine Notiz GEZIELT loeschen, waehrend jemand
-- anders (Eigentuemer oder notes.manage) spaeter unabhaengig davon den
-- umgebenden Ordner loescht und wiederherstellt -- und die gezielt entsorgte
-- Notiz wuerde dabei lautlos mit auferstehen.
--
-- Loesung: ein Marker auf notes.notes, der festhaelt, OB der aktuelle
-- Papierkorb-Zustand einer Notiz durch eine Ordner-Kaskade entstanden ist.
-- delete_folder_subtree setzt ihn zusammen mit deleted_at, restore_folder_subtree
-- liest ihn als zusaetzliche Bedingung UND setzt ihn beim Zuruecknehmen wieder
-- zurueck. Ein eigenstaendiges Loeschen/Wiederherstellen (deleteNote/
-- restoreNote, Task 9) setzt ihn ausdruecklich auf false.
--
-- Boolean statt z. B. eines nullable Zeitstempels oder einer Fremdschluessel-
-- Spalte auf den ausloesenden Ordner: es gibt genau zwei Zustaende
-- ("eigenstaendig" / "durch Kaskade"), keine dritte Information wird jemals
-- gebraucht -- WANN etwas geloescht wurde, steht bereits in deleted_at,
-- WELCHER Ordner betroffen war, bereits in notes.notes.folder_id. Ein
-- nullable Feld haette hier nur eine unnoetige dritte Zustandsdimension
-- (null vs. false vs. true) eingefuehrt, ohne zusaetzlichen Informationsgehalt.
--
-- Migrationsdateien aus Task 1/3/8 (20260801100000/100100/100300) sind laut
-- Auftrag abgeschlossen und werden NICHT angefasst -- die beiden betroffenen
-- RPC-Funktionen aus 100300 werden hier per CREATE OR REPLACE FUNCTION
-- erneut definiert (das aendert bestehende GRANTs nicht, Postgres behaelt sie
-- bei CREATE OR REPLACE bei, solange Signatur und Eigentuemer gleich bleiben)
-- und um die Kaskade-Semantik des neuen Feldes ergaenzt; ihr uebriger Rumpf
-- bleibt wortgleich zur Vorlage.
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Spalte + Schutz
-- ─────────────────────────────────────────────────────
alter table notes.notes
  add column if not exists trashed_by_folder_cascade boolean not null default false;

comment on column notes.notes.trashed_by_folder_cascade is
  'true, wenn der AKTUELLE Papierkorb-Zustand dieser Notiz durch das Loeschen ihres Ordners (notes.delete_folder_subtree) entstanden ist, statt durch ein eigenstaendiges deleteNote (Task 9). Steuert, ob notes.restore_folder_subtree diese Notiz beim Wiederherstellen des Ordners mitnimmt -- eine unabhaengig entsorgte Notiz soll dabei NICHT auferstehen.';

-- Nur zusammen mit deleted_at aenderbar (genau das Muster, das
-- delete_folder_subtree/restore_folder_subtree unten anwenden, und das
-- deleteNote/restoreNote in Task 9s Server-Aktion befolgen). Eine isolierte
-- Aenderung dieses Feldes haette keinen legitimen Aufrufer und koennte sonst
-- z. B. eine eigenstaendig geloeschte Notiz nachtraeglich "kaskadefaehig"
-- machen, ohne dass deleted_at je neu gesetzt wurde -- oder umgekehrt eine
-- kaskadierte Notiz aus der naechsten Ordner-Wiederherstellung herausloesen,
-- ohne dass je jemand mit Loesch-Autoritaet ueber sie entschieden haette.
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

  if new.trashed_by_folder_cascade is distinct from old.trashed_by_folder_cascade
     and new.deleted_at is not distinct from old.deleted_at then
    raise exception 'notes: trashed_by_folder_cascade wird ausschliesslich zusammen mit deleted_at ueber den Ordner-Papierkorb gepflegt und darf nicht unabhaengig gesetzt werden';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_notes_notes_trash_marker on notes.notes;
create trigger guard_notes_notes_trash_marker
before update on notes.notes
for each row
when (old.trashed_by_folder_cascade is distinct from new.trashed_by_folder_cascade)
execute function notes.guard_note_trash_cascade_marker();

-- Neu angelegte Funktion bekommt ohne diesen Schritt automatisch EXECUTE fuer
-- PUBLIC (Postgres-Standardrecht, derselbe Befund wie in 20260801100300) --
-- eine Trigger-Funktion braucht dafuer aber ohnehin kein eigenes
-- EXECUTE-Recht (sie laeuft implizit als Teil des UPDATE, nicht ueber einen
-- expliziten Funktionsaufruf einer Rolle), deshalb hier nur REVOKE, kein
-- GRANT -- die Funktions-Rechte-Bilanz (10 Funktionen mit EXECUTE fuer
-- "authenticated", 0 fuer PUBLIC) bleibt dadurch unveraendert.
revoke all on function notes.guard_note_trash_cascade_marker() from public, authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Ordner-Kaskade: Marker setzen/lesen (Neudefinition der Task-8-RPCs)
-- ─────────────────────────────────────────────────────
create or replace function notes.delete_folder_subtree(p_folder_id uuid)
returns uuid[]
language plpgsql
as $$
declare
  v_now timestamptz := now();
  v_folder_ids uuid[];
begin
  with updated as (
    update notes.folders f
       set deleted_at = v_now,
           updated_by = auth.uid()
     where f.tenant_id = public.current_tenant_id()
       and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
    returning f.id
  )
  select array_agg(id) into v_folder_ids from updated;

  -- Task 9: die kaskadierten Notizen bekommen trashed_by_folder_cascade =
  -- true -- Grundlage fuer restore_folder_subtree unten, um sie von
  -- eigenstaendig geloeschten Notizen (deleteNote) zu unterscheiden.
  if v_folder_ids is not null then
    update notes.notes n
       set deleted_at = v_now,
           updated_by = auth.uid(),
           trashed_by_folder_cascade = true
     where n.tenant_id = public.current_tenant_id()
       and n.deleted_at is null
       and n.folder_id = any(v_folder_ids);
  end if;

  return coalesce(v_folder_ids, '{}'::uuid[]);
end;
$$;

comment on function notes.delete_folder_subtree(uuid) is
  'Legt einen Ordner-Teilbaum und seine Notizen atomar in den Papierkorb (Task 8, Fix-Runde 1; Task 9 ergaenzt trashed_by_folder_cascade = true fuer die kaskadierten Notizen). SECURITY INVOKER: RLS des Aufrufers gilt unveraendert. Liefert die betroffenen Ordner-IDs (leeres Array = nichts betroffen, Ordner existiert nicht oder keine Autoritaet).';

create or replace function notes.restore_folder_subtree(p_folder_id uuid)
returns uuid[]
language plpgsql
as $$
declare
  v_folder_ids uuid[];
begin
  with updated as (
    update notes.folders f
       set deleted_at = null,
           updated_by = auth.uid()
     where f.tenant_id = public.current_tenant_id()
       and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
    returning f.id
  )
  select array_agg(id) into v_folder_ids from updated;

  -- Task 9: nur Notizen, die DURCH DIESE (ODER EINE FRUEHERE) Ordner-Kaskade
  -- im Papierkorb liegen (trashed_by_folder_cascade = true), werden mit
  -- wiederhergestellt. Eine eigenstaendig geloeschte Notiz (deleteNote,
  -- trashed_by_folder_cascade = false) bleibt bewusst im Papierkorb -- genau
  -- die Luecke, die Task 8s Review fuer den Moment offen liess, in dem ein
  -- eigenstaendiges Notiz-Loeschen ueberhaupt existiert.
  if v_folder_ids is not null then
    update notes.notes n
       set deleted_at = null,
           updated_by = auth.uid(),
           trashed_by_folder_cascade = false
     where n.tenant_id = public.current_tenant_id()
       and n.deleted_at is not null
       and n.trashed_by_folder_cascade = true
       and n.folder_id = any(v_folder_ids);
  end if;

  return coalesce(v_folder_ids, '{}'::uuid[]);
end;
$$;

comment on function notes.restore_folder_subtree(uuid) is
  'Holt einen Ordner-Teilbaum und die zuvor DURCH DIESE KASKADE mitgeloeschten Notizen atomar aus dem Papierkorb (Task 8, Fix-Runde 1; Task 9 grenzt per trashed_by_folder_cascade auf kaskadierte Notizen ein -- eigenstaendig geloeschte Notizen bleiben im Papierkorb). SECURITY INVOKER: RLS des Aufrufers gilt unveraendert. Liefert die betroffenen Ordner-IDs (leeres Array = nichts betroffen).';

commit;
