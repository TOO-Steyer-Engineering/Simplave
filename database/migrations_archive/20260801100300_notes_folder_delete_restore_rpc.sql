-- Notizen-Modul: atomare RPC-Funktionen fuer Ordner-Loeschen/-Wiederherstellen
-- File: 20260801100300_notes_folder_delete_restore_rpc.sql
--
-- Task 8, Fix-Runde 1, Important 1: deleteNoteFolder/restoreNoteFolder
-- setzten bisher den Ordner-Teilbaum und die zugehoerigen Notizen ueber ZWEI
-- getrennte PostgREST-Anfragen um -- zwei unabhaengige Transaktionen. Scheitert
-- die zweite (z. B. weil eine Notiz im Teilbaum nur ueber eine reine
-- Notiz-Schreibfreigabe erreichbar ist und der Identitaets-Trigger aus
-- 20260801100100_notes_rls.sql die deleted_at-Aenderung dafuer zu Recht
-- ablehnt), bleibt die erste bereits committet: der Ordner liegt im
-- Papierkorb, die Notiz nicht -- ein Zustand, den die Oberflaeche (Task 13)
-- nicht mehr sauber auflösen kann.
--
-- Loesung: eine einzige RPC-Funktion pro Richtung, aufgerufen ueber
-- PostgREST. Ein RPC-Aufruf ist EIN SQL-Kommando und laeuft damit in EINER
-- Transaktion -- schlaegt irgendein Schritt darin fehl (z. B. der
-- Identitaets-Trigger einer Notiz), rollt Postgres automatisch auch die
-- bereits erfolgten Aenderungen DERSELBEN Funktion zurueck. Kein
-- Ausnahme-Handling noetig, das ist Standard-Transaktionsverhalten fuer ein
-- einzelnes Kommando.
--
-- BEWUSST SECURITY INVOKER (der Default -- keine Klausel noetig, hier nur
-- als Kommentar zur Klarheit): die Funktion laeuft mit den Rechten und der
-- RLS des AUFRUFERS, genau wie die beiden getrennten UPDATE-Anfragen vorher.
-- Sie ist kein neues Berechtigungsprimitiv, nur ein Transaktionsrahmen um
-- exakt dieselben zwei UPDATE-Anweisungen, die die Server-Aktion bisher
-- direkt absetzte. Keine neue Rechteflaeche: kein SECURITY DEFINER, keine
-- GRANTs ueber EXECUTE auf die Funktionen selbst hinaus.
--
-- restoreNoteFolder bekommt hier zusaetzlich das Gegenstueck zur
-- Notizen-Kaskade beim Loeschen (vorher: nur Ordner wurden wiederhergestellt,
-- die zugehoerigen Notizen blieben im Papierkorb -- dieselbe Klasse von
-- "zwei-Schritte-aber-nur-einer-passiert"-Inkonsistenz, nur eine Ebene
-- hoeher).
--
-- Idempotent.

begin;

create or replace function notes.delete_folder_subtree(p_folder_id uuid)
returns uuid[]
language plpgsql
as $$
declare
  v_now timestamptz := now();
  v_folder_ids uuid[];
begin
  -- Schritt 1: Ordner und alle Nachfahren in den Papierkorb legen. RLS
  -- (notes_folders_update) und der Identitaets-Trigger fuer deleted_at
  -- gelten unveraendert -- diese Funktion prueft nichts selbst, sie
  -- buendelt nur.
  with updated as (
    update notes.folders f
       set deleted_at = v_now,
           updated_by = auth.uid()
     where f.tenant_id = public.current_tenant_id()
       and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
    returning f.id
  )
  select array_agg(id) into v_folder_ids from updated;

  -- Schritt 2: zugehoerige Notizen. Trifft ein Identitaets-Trigger auf eine
  -- einzelne Notiz (z. B. nur Notiz-Schreibfreigabe, keine Loesch-Autoritaet),
  -- bricht die ganze Funktion mit einer Ausnahme ab -- und damit rollt
  -- Postgres auch Schritt 1 zurueck. Das ist die geforderte Alles-oder-
  -- Nichts-Semantik.
  if v_folder_ids is not null then
    update notes.notes n
       set deleted_at = v_now,
           updated_by = auth.uid()
     where n.tenant_id = public.current_tenant_id()
       and n.deleted_at is null
       and n.folder_id = any(v_folder_ids);
  end if;

  return coalesce(v_folder_ids, '{}'::uuid[]);
end;
$$;

comment on function notes.delete_folder_subtree(uuid) is
  'Legt einen Ordner-Teilbaum und seine Notizen atomar in den Papierkorb (Task 8, Fix-Runde 1). SECURITY INVOKER: RLS des Aufrufers gilt unveraendert. Liefert die betroffenen Ordner-IDs (leeres Array = nichts betroffen, Ordner existiert nicht oder keine Autoritaet).';

create or replace function notes.restore_folder_subtree(p_folder_id uuid)
returns uuid[]
language plpgsql
as $$
declare
  v_folder_ids uuid[];
begin
  -- Schritt 1: Ordner und alle Nachfahren aus dem Papierkorb holen.
  with updated as (
    update notes.folders f
       set deleted_at = null,
           updated_by = auth.uid()
     where f.tenant_id = public.current_tenant_id()
       and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
    returning f.id
  )
  select array_agg(id) into v_folder_ids from updated;

  -- Schritt 2: Gegenstueck zur Notizen-Kaskade in delete_folder_subtree --
  -- nur Notizen, die zuvor durch das Loeschen des Ordners mit in den
  -- Papierkorb gelegt wurden (deleted_at gesetzt), werden mit
  -- wiederhergestellt. Auch hier gilt: scheitert ein Identitaets-Trigger an
  -- einer einzelnen Notiz, bricht die gesamte Funktion ab und Schritt 1
  -- wird zurueckgerollt.
  if v_folder_ids is not null then
    update notes.notes n
       set deleted_at = null,
           updated_by = auth.uid()
     where n.tenant_id = public.current_tenant_id()
       and n.deleted_at is not null
       and n.folder_id = any(v_folder_ids);
  end if;

  return coalesce(v_folder_ids, '{}'::uuid[]);
end;
$$;

comment on function notes.restore_folder_subtree(uuid) is
  'Holt einen Ordner-Teilbaum und seine zuvor mitgeloeschten Notizen atomar aus dem Papierkorb (Task 8, Fix-Runde 1). SECURITY INVOKER: RLS des Aufrufers gilt unveraendert. Liefert die betroffenen Ordner-IDs (leeres Array = nichts betroffen).';

-- ─────────────────────────────────────────────────────
-- Funktions-Rechte (eigener Block, ergaenzt die Namensliste aus
-- 20260801100100_notes_rls.sql -- diese wird bewusst NICHT erneut
-- ausgefuehrt, ein wiederholtes "revoke all on all functions" wuerde auch
-- die dort bereits gewaehrten acht Funktionen treffen und muesste sie hier
-- blind mit-regrannten. Stattdessen: nur die beiden neuen Funktionen).
-- ─────────────────────────────────────────────────────
-- Neu angelegte Funktionen bekommen ohne diesen Schritt automatisch
-- EXECUTE fuer PUBLIC (Postgres-Standardrecht) -- derselbe Befund wie in
-- 20260801100100_notes_rls.sql, Runde 7, Befund F2, hier vorsorglich von
-- Anfang an behoben statt nachtraeglich.
revoke all on function notes.delete_folder_subtree(uuid) from public, authenticated;
revoke all on function notes.restore_folder_subtree(uuid) from public, authenticated;

grant execute on function notes.delete_folder_subtree(uuid) to authenticated;
grant execute on function notes.restore_folder_subtree(uuid) to authenticated;

commit;
