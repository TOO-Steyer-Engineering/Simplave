-- Notizen-Modul: Rechtefunktionen und RLS (Stufe 1)
-- File: 20260801100100_notes_rls.sql
--
-- Dieselbe Reihenfolge wie src/lib/notes/permission-resolution.ts:
--   1) Eigentuemer -> write
--   2) notes.manage im Bereich 'company' -> write
--   3) hoechste zutreffende Freigabe
--   4) sonst none
--
-- Idempotent.

begin;

-- Empfaengerauflösung fuer den aktuellen Benutzer.
create or replace function notes.share_matches_current_user(s notes.shares)
returns boolean
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  select case s.grantee_type
    when 'everyone'   then true
    when 'user'       then s.grantee_id = auth.uid()
    when 'role'       then exists (
                            select 1 from public.user_roles ur
                             where ur.user_id = auth.uid()
                               and ur.tenant_id = public.current_tenant_id()
                               and ur.role_id = s.grantee_id)
    when 'department' then exists (
                            select 1 from public.hr_core_employees e
                             where e.id = public.current_employee_id()
                               and e.department_id = s.grantee_id)
    else false
  end;
$$;

comment on function notes.share_matches_current_user(notes.shares) is
  'Prueft, ob eine Freigabe den aktuellen Benutzer erreicht (Person, Rolle, Abteilung, alle).';

-- Wirksames Recht an einem Ordner: 'none' | 'read' | 'write'.
create or replace function notes.folder_permission(p_folder_id uuid)
returns text
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  with f as (
    select id, scope, owner_id, ancestor_ids || id as chain
      from notes.folders
     where id = p_folder_id
       and tenant_id = public.current_tenant_id()
  )
  select case
    when not exists (select 1 from f) then 'none'
    when (select owner_id from f) = auth.uid() then 'write'
    when public.has_permission('notes.manage') and (select scope from f) = 'company' then 'write'
    else coalesce((
      -- count(*) = 0 muss explizit abgefragt werden: eine Aggregatabfrage
      -- ohne GROUP BY liefert auch bei null passenden Zeilen genau eine
      -- Zeile (bool_or = null). Ohne die Zaehlung wuerde CASE .. ELSE
      -- 'read' liefern, obwohl keine Freigabe existiert, und das
      -- aeussere coalesce(..., 'none') griffe nie.
      select case
        when count(*) = 0 then null
        when bool_or(s.permission = 'write') then 'write'
        else 'read'
      end
        from notes.shares s, f
       where s.tenant_id = public.current_tenant_id()
         and s.target_type = 'folder'
         and s.target_id = any(f.chain)
         and notes.share_matches_current_user(s)
    ), 'none')
  end;
$$;

-- Wirksames Recht an einer Notiz: 'none' | 'read' | 'write'.
create or replace function notes.effective_permission(p_note_id uuid)
returns text
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  with n as (
    select nt.id, nt.owner_id, nt.inherit_shares, f.scope,
           case when nt.inherit_shares then f.ancestor_ids || f.id else '{}'::uuid[] end as chain
      from notes.notes nt
      join notes.folders f on f.id = nt.folder_id and f.tenant_id = nt.tenant_id
     where nt.id = p_note_id
       and nt.tenant_id = public.current_tenant_id()
  )
  select case
    when not exists (select 1 from n) then 'none'
    when (select owner_id from n) = auth.uid() then 'write'
    when public.has_permission('notes.manage') and (select scope from n) = 'company' then 'write'
    else coalesce((
      -- Gleicher Grund wie in notes.folder_permission: ohne count(*) = 0
      -- wuerde eine leere Trefferliste faelschlich 'read' statt null liefern.
      select case
        when count(*) = 0 then null
        when bool_or(s.permission = 'write') then 'write'
        else 'read'
      end
        from notes.shares s, n
       where s.tenant_id = public.current_tenant_id()
         and notes.share_matches_current_user(s)
         and (
           (s.target_type = 'folder' and s.target_id = any(n.chain))
           or (s.target_type = 'note' and s.target_id = n.id)
         )
    ), 'none')
  end;
$$;

-- Ob der aktuelle Benutzer eine Freigabe auf dieses Ziel anlegen, aendern
-- oder loeschen darf: Eigentuemer des Ziels, oder notes.manage UND das Ziel
-- liegt im Unternehmensbereich (scope = 'company'). Fuer Notizen wird der
-- Bereich vom zugehoerigen Ordner geholt, Notizen haben keine eigene
-- scope-Spalte. Eine einzige Stelle fuer diese Pruefung, damit sie in
-- notes_shares_write sowohl in USING als auch in WITH CHECK identisch
-- angewendet wird (siehe Review: USING wird bei INSERT nicht ausgewertet,
-- die alte Fassung liess dadurch beliebige Selbst-Freigaben zu).
create or replace function notes.can_administer_share_target(p_target_type text, p_target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  select case p_target_type
    when 'folder' then exists (
      select 1 from notes.folders f
       where f.id = p_target_id
         and f.tenant_id = public.current_tenant_id()
         and (f.owner_id = auth.uid()
              or (f.scope = 'company' and public.has_permission('notes.manage'))))
    when 'note' then exists (
      select 1 from notes.notes n
      join notes.folders f on f.id = n.folder_id and f.tenant_id = n.tenant_id
       where n.id = p_target_id
         and n.tenant_id = public.current_tenant_id()
         and (n.owner_id = auth.uid()
              or (f.scope = 'company' and public.has_permission('notes.manage'))))
    else false
  end;
$$;

comment on function notes.can_administer_share_target(text, uuid) is
  'Freigaben verwalten darf nur der Eigentuemer des Ziels, oder notes.manage im Unternehmensbereich. Nie im persoenlichen Bereich einer fremden Person.';

-- ─────────────────────────────────────────────────────
-- Runde 5: Hilfsfunktionen gegen "Geister-Ziele"
-- ─────────────────────────────────────────────────────
-- notes.shares.target_id ist polymorph (target_type entscheidet, auf welche
-- Tabelle es zeigt) -- ein echter Fremdschluessel ist daher nicht moeglich.
-- Beide Funktionen sind bewusst SECURITY DEFINER: sie werden in
-- RLS-Ausdruecken verwendet, und ein "exists (select 1 from notes.folders ...)"
-- direkt in einer Policy waere selbst wieder RLS-gefiltert. Ein Angreifer
-- koennte sonst genau die Zeilen, die er nicht sehen darf, als "existiert
-- nicht" erscheinen lassen und die Pruefung damit ins Gegenteil verkehren.
create or replace function notes.share_target_exists(p_target_type text, p_target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  -- Mandantenfilter (Runde 6, opportunistisch): ohne ihn waere die Funktion
  -- ein Existenz-Orakel ueber Mandantengrenzen hinweg. Ein Ziel in einem
  -- FREMDEN Mandanten gilt hier bewusst als "nicht vorhanden" -- die
  -- Rechtefunktionen werten es ohnehin nie aus.
  select case p_target_type
    when 'folder' then exists (
      select 1 from notes.folders f
       where f.id = p_target_id
         and f.tenant_id = public.current_tenant_id())
    when 'note'   then exists (
      select 1 from notes.notes n
       where n.id = p_target_id
         and n.tenant_id = public.current_tenant_id())
    else false
  end;
$$;

comment on function notes.share_target_exists(text, uuid) is
  'Existiert die Zielzeile einer Freigabe noch? RLS-unabhaengig, damit eine fuer den Aufrufer unsichtbare Zeile nicht faelschlich als "geloescht" gilt.';

-- Verhindert den "Phantom-Vorfahr": notes.shares.target_id hat keinen
-- Fremdschluessel, und ancestor_ids ist eine reine uuid-Liste. Duerfte ein
-- Aufrufer den Primaerschluessel einer neuen Zeile frei waehlen, koennte er
-- eine Zeile an genau der id anlegen, auf die eine bestehende Freigabe zeigt
-- oder die in einer bestehenden Vorfahrenkette steht -- und sich damit
-- fremde Reichweite anheften, ohne je Autoritaet ueber fremde Inhalte gehabt
-- zu haben (Review Runde 5, Widening 2). Deshalb: eine id, auf die es bereits
-- eine Freigabe gibt oder die bereits als Vorfahr auftaucht, darf nicht neu
-- belegt werden.
create or replace function notes.target_id_already_referenced(p_target_type text, p_target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  -- Mandantenfilter (Runde 6, opportunistisch): sonst verraet die Funktion,
  -- ob eine id in einem fremden Mandanten benutzt wird. Fuer die Aussage
  -- ("darf diese id neu belegt werden?") ist ausschliesslich der eigene
  -- Mandant relevant -- Ketten und Freigaben wirken nie ueber Mandanten hinweg.
  select exists (
           select 1 from notes.shares s
            where s.target_type = p_target_type
              and s.target_id = p_target_id
              and s.tenant_id = public.current_tenant_id())
      or (p_target_type = 'folder'
          and exists (
            -- Containment-Form (@>) nutzt idx_notes_folders_ancestors (GIN).
            select 1 from notes.folders f
             where f.ancestor_ids @> array[p_target_id]
               and f.tenant_id = public.current_tenant_id()));
$$;

comment on function notes.target_id_already_referenced(text, uuid) is
  'Ist diese id bereits Ziel einer Freigabe oder Glied einer Vorfahrenkette? Eine solche id darf nicht mit einer neuen Zeile belegt werden (Phantom-Vorfahr).';

-- ─────────────────────────────────────────────────────
-- Runde 7: interner Wartungsmodus (zeilenbezogen)
-- ─────────────────────────────────────────────────────
-- Die beiden Helfer der Verschiebe-Regel aus Runde 6
-- (subtree_has_foreign_content, move_target_adds_shares) sind mit der Regel
-- selbst entfallen: der Projektinhaber hat entschieden, dass der ORDNER
-- ueber seine Inhalte bestimmt -- Inhalte folgen ihrem Ordner, auch fremde.
-- Damit war die Regel nicht bloss ueberfluessig, sondern falsch. Sie waren
-- ausserdem ueber Mandantengrenzen befragbar (Runde 7, Befund F3) -- das
-- erledigt sich mit dem Loeschen.
drop function if exists notes.subtree_has_foreign_content(uuid, uuid, uuid);
drop function if exists notes.move_target_adds_shares(uuid, uuid[], uuid);

-- Einige Vorgaenge dieser Migration muessen Zeilen anfassen, die dem
-- Handelnden nicht gehoeren -- namentlich die Rettung fremder Inhalte vor dem
-- Loeschen eines Ordners (Produktentscheid Runde 6). Die Identitaets-Trigger
-- wuerden das zu Recht ablehnen, weil auth.uid() dabei der Loeschende bleibt.
--
-- WAS DIESER SCHALTER GARANTIERT -- und was nicht (Runde 7, Befund F4):
--   * current_user ist NICHT der Aufrufer, sondern die Rolle des innersten
--     security-definer-Rahmens. Fuer ein UPDATE, das eine anfrage-gebundene
--     Sitzung DIREKT absetzt, ist current_user die Anfrage-Rolle -- der
--     Schalter ist dort also aus, egal welche GUC gesetzt wurde. Insofern
--     traegt die Bedingung.
--   * INNERHALB einer security-definer-Funktion dieses Schemas ist sie
--     dagegen automatisch erfuellt. Die alte Fassung war damit ambient: jede
--     kuenftige definer-Schreibfunktion (Tasks 8/9/10 bringen genau solche)
--     haette mit einer vom Aufrufer gesetzten GUC saemtliche
--     Identitaets-Trigger stillgelegt, ohne dass das jemandem auffaellt.
--
-- Deshalb ist der Schalter jetzt ZEILENBEZOGEN: die GUC traegt nicht mehr
-- "on", sondern die Liste genau der Zeilen-ids, fuer die der laufende
-- Wartungsvorgang die Trigger aussetzt. Eine definer-Funktion muss jede Zeile
-- ausdruecklich benennen; ein vergessener oder untergeschobener Schalter
-- wirkt fuer keine einzige andere Zeile. Die Funktion selbst ist bewusst
-- NICHT security definer -- sie muss current_user des AUFRUFERS sehen.
drop function if exists notes.is_internal_maintenance();

create or replace function notes.is_internal_maintenance(p_row_id uuid)
returns boolean
language sql
stable
as $$
  select current_user = (
           select pg_catalog.pg_get_userbyid(c.relowner)
             from pg_catalog.pg_class c
            where c.oid = 'notes.folders'::regclass)
     and p_row_id::text = any(
           string_to_array(coalesce(current_setting('notes.maintenance_rows', true), ''), ','));
$$;

comment on function notes.is_internal_maintenance(uuid) is
  'Zeilenbezogener Wartungsmodus: setzt die Identitaets-Trigger nur fuer ausdruecklich benannte Zeilen aus, und nur wenn current_user der Tabelleneigentuemer ist (in einer anfrage-gebundenen Sitzung nie direkt erreichbar).';

-- Runde 8 (Befund N2): wie viel FREMDES liegt in diesem Teilbaum? Grundlage
-- der Invariante "privat machen kann nur, wem alles darin gehoert". Bewusst
-- security definer: unter der RLS des Handelnden sind fremde Ordner und
-- Notizen im eigenen Baum teilweise unsichtbar (effective_permission kennt
-- keinen "Ordner-Eigentuemer sieht fremde Notiz"-Pfad) -- die Zaehlung liefe
-- leer und die Invariante waere wertlos.
--
-- Eigentuemerlose Zeilen (owner_id is null, moeglich weil owner_id per
-- "on delete set null" am Profil haengt) zaehlen hier bewusst NICHT als
-- fremd: sie gehoeren niemandem, und fuer sie greift die eigene, sprechende
-- Meldung in notes.cascade_folder_scope().
--
-- Der Mandant wird aus dem Ordner selbst abgeleitet und NICHT als Parameter
-- genommen -- das war der Befund F3 aus Runde 7 an den Vorgaengerfunktionen.
-- Runde 9: p_actor ist entfallen. Als frei waehlbarer Parameter machte er die
-- Funktion zu einem Eigentums-Orakel innerhalb des Mandanten -- jeder
-- authentifizierte Aufrufer konnte nach einem Teilbaum fragen, den er gar
-- nicht sehen darf, und Zeilen- und Eigentuemerzahlen zurueckbekommen. Das
-- widersprach dem Grundsatz aus Runde 7: eine anfrage-erreichbare
-- definer-Funktion leitet ihren Bezugsrahmen selbst ab, statt ihn entgegen-
-- zunehmen. Die Invariante hat ohnehin nie etwas anderes als auth.uid()
-- uebergeben.
drop function if exists notes.count_foreign_in_subtree(uuid, uuid);

create or replace function notes.count_foreign_in_subtree(
  p_folder_id uuid,
  out n_rows   bigint,
  out n_owners bigint)
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  -- Mandantenschranke (Lehre aus Befund F3, Runde 7): die Funktion wird von
  -- den Identitaets-Triggern aufgerufen und muss deshalb fuer "authenticated"
  -- ausfuehrbar sein. Ohne diese Zeile waere sie ein Zaehl-Orakel ueber
  -- fremde Mandanten. Ausserhalb des eigenen Mandanten liefert sie 0/0 --
  -- ungefaehrlich, weil der Trigger ohnehin nur Zeilen des eigenen Mandanten
  -- sieht (tenant_id ist unveraenderlich, RLS filtert davor).
  select count(*)::bigint, count(distinct s.owner_id)::bigint
    from (
      select f.owner_id
        from notes.folders f
       where f.tenant_id = (select f2.tenant_id from notes.folders f2
                             where f2.id = p_folder_id
                               and f2.tenant_id = public.current_tenant_id())
         and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
         and f.owner_id is not null
         and f.owner_id is distinct from auth.uid()
      union all
      select n.owner_id
        from notes.notes n
        join notes.folders f on f.id = n.folder_id and f.tenant_id = n.tenant_id
       where n.tenant_id = (select f2.tenant_id from notes.folders f2
                             where f2.id = p_folder_id
                               and f2.tenant_id = public.current_tenant_id())
         and (f.id = p_folder_id or f.ancestor_ids @> array[p_folder_id])
         and n.owner_id is not null
         and n.owner_id is distinct from auth.uid()
    ) s;
$$;

comment on function notes.count_foreign_in_subtree(uuid) is
  'Zaehlt Ordner und Notizen im Teilbaum, die dem Handelnden nicht gehoeren. Grundlage der Invariante "privat machen kann nur, wem alles darin gehoert" (Review Runde 8, Befund N2).';

-- Runde 8 (Befund N3): dieselbe Autoritaet wie fuer das Loeschen der Notiz
-- selbst -- Eigentuemer, oder notes.manage mit tatsaechlichem Schreibrecht.
-- Wird von den Loesch-Policies auf note_versions und note_attachments
-- benutzt: eine blosse write-Freigabe macht zum Bearbeiter, nicht zum
-- Vernichter der Versionsgeschichte.
create or replace function notes.can_delete_note_content(p_note_id uuid)
returns boolean
language sql
stable
security definer
set search_path = notes, public, pg_temp
as $$
  select exists (
    select 1 from notes.notes n
     where n.id = p_note_id
       and n.tenant_id = public.current_tenant_id()
       and (n.owner_id = auth.uid()
            or (public.has_permission('notes.manage')
                and notes.effective_permission(n.id) = 'write')));
$$;

comment on function notes.can_delete_note_content(uuid) is
  'Darf der aktuelle Benutzer Versionen/Anhaenge dieser Notiz loeschen? Gleiche Autoritaet wie das Loeschen der Notiz selbst (Review Runde 8, Befund N3).';

-- Verhindert, dass Eigentuemer/Bereich/Mandant/Elternordner eines Ordners
-- ueber den normalen Update-Pfad geaendert werden. WITH CHECK sieht die
-- alte Zeile nicht, deshalb ein Trigger: nur der jeweils AKTUELLE
-- Eigentuemer darf owner_id/scope bewusst aendern (Selbstuebertragung);
-- tenant_id ist immer unveraenderlich. Eine kuenftige Eigentumsuebertragung
-- durch notes.manage braucht einen eigenen, dedizierten Weg ausserhalb
-- dieses generischen Update-Pfads (z. B. eine security-definer-Funktion) —
-- nicht Teil dieser Stufe, siehe aber den Bypass-Schalter unten.
create or replace function notes.guard_folder_identity_columns()
returns trigger
language plpgsql
as $$
declare
  v_foreign_rows   bigint;
  v_foreign_owners bigint;
begin
  -- Einzig sanktionierter Bypass (Review Runde 2, offener Punkt 4; verschaerft
  -- in Runde 3, opportunistischer Punkt): eine bewusst gesetzte, kurzlebige
  -- Session-Einstellung fuer genau eine Transaktion -- ausschliesslich fuer
  -- Migrationen, Seeds/Backfills und service-role-Wartung, die
  -- owner_id/scope/parent_id/ancestor_ids aendern muessen, ohne "Eigentuemer"
  -- im Sinne von auth.uid() zu sein.
  --
  -- KLARSTELLUNG (Review Runde 4): eine kuenftige Eigentumsuebertragung durch
  -- notes.manage (Stufe 2) kann diesen Bypass NICHT nutzen. Die zusaetzliche
  -- Bedingung auth.uid() is null (unten) schliesst genau das aus: jeder
  -- anfrage-gebundene Pfad (PostgREST, Server-Action mit Benutzer-JWT) hat ein
  -- gesetztes auth.uid() und faellt daher nie in den Bypass. Wer die
  -- Eigentumsuebertragung in Stufe 2 baut, braucht einen eigenen Mechanismus --
  -- z. B. eine security-definer-Funktion, die die manage-Berechtigung des
  -- Aufrufers selbst prueft und die Aenderung intern durchfuehrt, oder einen
  -- expliziten zusaetzlichen Zweig in diesem Trigger. Den Bypass "einfach aus
  -- dem Request heraus setzen" funktioniert nicht und soll auch nicht
  -- funktionieren.
  --
  -- Die GUC allein reicht als Schranke NICHT: Rolle "authenticated" kann
  -- set_config('notes.allow_identity_change', 'on', true) selbst aufrufen
  -- (in der Praxis ueber PostgREST nicht erreichbar, da ein Client keine GUC
  -- benennen kann, und keine Anwendungslogik das je tut -- aber das ist
  -- Tiefenverteidigung, kein struktureller Schutz). Deshalb zusaetzlich
  -- auth.uid() is null verlangen: das gilt fuer Migrationen, Seeds und
  -- service_role-Verbindungen (kein request.jwt.claims mit "sub" gesetzt),
  -- aber nie fuer eine echte authentifizierte Anfrage -- ein anfrage-
  -- gebundener Aufrufer kann sein eigenes auth.uid() nicht auf null faelschen.
  -- Fehlt die GUC, hat sie einen anderen Wert als 'on', oder ist auth.uid()
  -- gesetzt, greift der Schutz unveraendert -- fail closed. NIEMALS aus
  -- anfrage-gebundenem Code (API-Handler, PostgREST-Request-Kontext) setzen;
  -- nur aus vertrauenswuerdigen, serverseitig kontrollierten Skripten/
  -- Migrationen/Funktionen, und nur fuer die Dauer der einen Transaktion
  -- (set_config(..., true) mit is_local = true).
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  -- Interner Wartungsmodus (Runde 6, in Runde 7 zeilenbezogen gemacht -- siehe
  -- notes.is_internal_maintenance): die Rettung fremder Inhalte vor dem
  -- Loeschen eines Ordners muss fremde Zeilen umhaengen, waehrend auth.uid()
  -- der Loeschende bleibt. Gilt nur fuer die ausdruecklich benannte Zeile.
  if notes.is_internal_maintenance(new.id) then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id eines Ordners ist unveraenderlich';
  end if;

  -- KRITISCH (Review Runde 4): ancestor_ids ist die Spalte, aus der
  -- notes.folder_permission und notes.effective_permission die Freigabenkette
  -- bilden (ancestor_ids || id). Sie war direkt beschreibbar: Task 1s
  -- sync_folder_ancestors haengt an "before insert or update OF parent_id,
  -- scope" -- ein UPDATE, dessen SET-Liste NUR ancestor_ids nennt, loest ihn
  -- nicht aus, der Wert wird also nicht neu berechnet. Und die WHEN-Klausel
  -- dieses Triggers kannte ancestor_ids bisher nicht, sodass die
  -- Verschiebe-Autoritaet aus Runde 2 schlicht umgangen werden konnte, indem
  -- man parent_id gar nicht anfasst. Ein Inhaber einer blossen write-Freigabe
  -- konnte damit einem fremden Ordner eine erfundene Vorfahrenkette
  -- unterschieben (z. B. auf einen eigenen Ordner mit everyone/read-Freigabe)
  -- und den kompletten fremden Teilbaum offenlegen; Task 1s
  -- reindex_folder_descendants verteilt die gefaelschte Kette anschliessend
  -- noch ueber alle Nachfahren.
  --
  -- ancestor_ids ist eine rein trigger-gepflegte Spalte -- KEIN Aufrufer hat
  -- je einen legitimen Grund, sie zu setzen. Deshalb wird eine
  -- aufrufer-initiierte Aenderung nicht "autorisiert", sondern grundsaetzlich
  -- abgelehnt (restriktiv per Default).
  --
  -- Warum das die legitimen Wege nicht trifft (empirisch geprueft, siehe
  -- Report Runde 4): BEFORE-ROW-Trigger derselben Tabelle feuern in
  -- alphabetischer Reihenfolge ihres Namens -- guard_notes_folders_identity
  -- laeuft vor sync_ancestors_notes_folders. Zum Zeitpunkt dieser Pruefung
  -- traegt NEW also noch exakt das, was der Aufrufer geschrieben hat, nicht
  -- den spaeter berechneten Wert. Bei einem normalen Verschieben
  -- (set parent_id = ...) und bei Task 1s Kaskade
  -- (set parent_id = child.parent_id) ist NEW.ancestor_ids folglich identisch
  -- mit OLD.ancestor_ids und diese Pruefung greift nicht; erst danach setzt
  -- sync_folder_ancestors den korrekten neuen Wert. INSERTs sind ohnehin nicht
  -- betroffen (dieser Trigger ist BEFORE UPDATE; beim INSERT ueberschreibt
  -- sync_folder_ancestors ein mitgeliefertes ancestor_ids bedingungslos).
  if new.ancestor_ids is distinct from old.ancestor_ids then
    raise exception 'notes: ancestor_ids wird ausschliesslich von notes.sync_folder_ancestors gepflegt und darf nicht vom Aufrufer gesetzt werden';
  end if;

  -- Eigener Sweep (Review Runde 4): der Primaerschluessel gehoert zur selben
  -- Klasse. notes.shares.target_id hat bewusst KEINEN Fremdschluessel auf
  -- folders/notes -- wer die id eines fremden Ordners auf eine verwaiste,
  -- breit freigegebene id umschreiben koennte, wuerde damit eine fremde
  -- Freigabe auf fremde Inhalte ziehen. In der aktuellen Konstellation
  -- scheitert das bereits an Postgres selbst (bei UPDATE wird die
  -- SELECT-Policy zusaetzlich als WITH CHECK auf die neue Zeile angewandt,
  -- und folder_permission(neue id) liefert 'none', weil die Zeile unter der
  -- neuen id im Snapshot nicht sichtbar ist -- empirisch nachgewiesen). Das
  -- ist aber ein Nebeneffekt der Policy-Formulierung, kein ausgesprochener
  -- Schutz: er faellt weg, sobald die SELECT-Policy je gelockert wird oder ein
  -- security-definer-Schreibpfad dazukommt. Deshalb hier ausdruecklich:
  -- Primaerschluessel sind unveraenderlich.
  if new.id is distinct from old.id then
    raise exception 'notes: id eines Ordners ist unveraenderlich';
  end if;

  if new.owner_id is distinct from old.owner_id
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf Eigentuemer oder Bereich eines Ordners aendern';
  end if;

  -- Runde 9: ein Ordner darf seinen Eigentuemer nicht VERLIEREN. Bisher
  -- verbot der Zweig darueber nur die Uebertragung durch Fremde -- der
  -- Eigentuemer selbst konnte owner_id auf null setzen und damit einen Ordner
  -- hinterlassen, den niemand mehr verwalten, freigeben oder loeschen kann
  -- (und der ausserdem den Bereichswechsel des ganzen Baums blockiert, siehe
  -- die Meldung in notes.cascade_folder_scope). Uebertragen statt leeren.
  --
  -- Der Fremdschluessel notes.folders.owner_id -> public.profiles hat
  -- "on delete set null"; dieser Weg wird dadurch NICHT schlechter: er
  -- scheitert schon heute am Zweig darueber (die Kaskade laeuft mit einem
  -- auth.uid(), das nie der Eigentuemer ist). Das Loeschen eines Profils mit
  -- Notizen-Ordnern braucht also ohnehin den sanktionierten Bypass -- siehe
  -- den entsprechenden Vermerk im Bericht.
  if new.owner_id is null and old.owner_id is not null then
    raise exception 'notes: ein Ordner darf seinen Eigentuemer nicht verlieren -- Eigentum an eine andere Person uebertragen statt zu leeren';
  end if;

  -- Bereichswechsel: weiterhin nur durch den aktuellen Eigentuemer -- mit
  -- EINER Ausnahme, die der Bereichs-Kaskade aus Runde 6 (Befund L1) den Weg
  -- freimacht: das blosse NACHZIEHEN an den bereits geaenderten Elternordner.
  -- Das gewaehrt niemandem etwas Neues, denn Task 1s sync_folder_ancestors
  -- laesst fuer einen Unterordner ohnehin ausschliesslich den Bereich seines
  -- Elternordners zu -- ein anderer Wert ist gar nicht erreichbar. Die
  -- Elternabfrage laeuft bewusst unter der RLS des Aufrufers: wer den
  -- Elternordner nicht sieht, faellt in die Ablehnung (fail closed). Die
  -- Kaskadenfunktion ist security definer und sieht ihn deshalb immer.
  -- Befund F1 (Runde 7): die Ausnahme fragte den Ordner mit
  -- "p.id = NEW.parent_id" ab -- ein Wert, den derselbe UPDATE mitliefert.
  -- Ein notes.manage-Inhaber konnte damit in EINEM Befehl parent_id auf seine
  -- eigene persoenliche everyone/write-Wurzel und scope auf 'personal' setzen:
  -- beide Zweige gingen durch, und ein Unbeteiligter hatte danach write auf
  -- die fremde Notiz darin. Die Ausnahme muss sich auf den AKTUELLEN
  -- Elternordner beziehen (OLD.parent_id), damit sie vom selben Befehl nicht
  -- steuerbar ist. Der Kaskaden-Nachzug erfuellt das: dort steht nur scope in
  -- der SET-Liste, OLD.parent_id ist also der bereits umgestellte
  -- Elternordner. Der zweite Riegel gegen dieselbe Konstellation steht im
  -- parent_id-Zweig weiter unten (Bereichswechsel und Verschieben nie im
  -- selben Schritt).
  if new.scope is distinct from old.scope
     and auth.uid() is distinct from old.owner_id
     and not exists (
       select 1 from notes.folders p
        where p.id = old.parent_id
          and p.tenant_id = old.tenant_id
          and p.scope = new.scope
     ) then
    raise exception 'notes: nur der aktuelle Eigentuemer darf Eigentuemer oder Bereich eines Ordners aendern';
  end if;

  -- Befund N2 (Runde 8): die Bereichs-Kaskade selbst ist richtig und bleibt --
  -- sie ist das entschiedene Modell. Angreifbar war die KOMPOSITION aus drei
  -- je fuer sich erlaubten Schritten: notes.manage haengt einen fremden
  -- Unternehmensbaum unter den eigenen Unternehmensordner, stellt den eigenen
  -- Ordner auf persoenlich (die Kaskade zieht den fremden Baum mit) und legt
  -- dann eine everyone/write-Freigabe darauf. Ergebnis waere fremdes Material
  -- im eigenen persoenlichen Bereich -- der Fall, den die Spec ausdruecklich
  -- ausschliesst.
  --
  -- INVARIANTE: privat machen kann nur, wem alles darin gehoert. Sie sitzt
  -- hier und nicht in der Kaskade, damit sie den Vorgang ablehnt, bevor
  -- irgendetwas umgestellt wurde. Fuer die kaskadierten Nachfahren ist sie
  -- automatisch erfuellt: haette der Teilbaum Fremdes enthalten, waere schon
  -- der ausloesende Schritt gescheitert.
  if new.scope = 'personal' and old.scope is distinct from new.scope then
    select f.n_rows, f.n_owners into v_foreign_rows, v_foreign_owners
      from notes.count_foreign_in_subtree(new.id) f;
    if v_foreign_rows > 0 then
      raise exception 'notes: Ordner kann nicht auf persoenlich gestellt werden -- im Teilbaum liegen % Eintraege von % anderen Personen. Persoenlich stellen kann nur, wem alles darin gehoert.', v_foreign_rows, v_foreign_owners;
    end if;
  end if;

  -- Befund S4 (Runde 7): deleted_at ist ab Task 13 die Papierkorb-Markierung
  -- und wird bereits heute von der Rettungsmechanik benutzt. Wer nur eine
  -- write-Freigabe haelt, darf Inhalte BEARBEITEN -- Loeschen ist kein
  -- Bearbeiten. Deshalb dieselbe Autoritaet wie fuer das echte DELETE
  -- (notes_folders_delete): Eigentuemer, oder notes.manage im
  -- Unternehmensbereich.
  if new.deleted_at is distinct from old.deleted_at
     and not (
       auth.uid() = old.owner_id
       or (old.scope = 'company' and public.has_permission('notes.manage'))
     ) then
    raise exception 'notes: einen Ordner in den Papierkorb legen oder daraus zurueckholen darf nur der Eigentuemer oder notes.manage (Unternehmensbereich)';
  end if;

  -- IMPORTANT 3 (Review Runde 2, offener Punkt 3): Verschieben (parent_id
  -- aendern) darf die Reichweite fremder Freigaben nicht heimlich
  -- vergroessern. folder_permission/effective_permission leiten sich aus
  -- den Vorfahren (ancestor_ids) ab -- wer nur eine write-Freigabe auf
  -- einen Ordner haelt (nicht dessen Eigentuemer), koennte ihn sonst unter
  -- einen eigenen Baum mit einer breiten everyone/read-Freigabe haengen
  -- und damit alle enthaltenen Notizen auf einen Schlag offenlegen -- ohne
  -- dass der eigentliche Eigentuemer das je erlaubt haette. Verschieben
  -- braucht deshalb dieselbe Autoritaet wie Eigentuemer-/Bereichs-
  -- aenderungen (aktueller Eigentuemer, oder notes.manage im
  -- Unternehmensbereich) UND Schreibrecht am Zielordner -- analog zur
  -- Insert-Policy, die das Anlegen unter einem nur lesbaren Ordner
  -- ebenfalls verbietet. Der Bereichsabgleich zwischen alt und neuem
  -- Elternordner bleibt Aufgabe von Task 1s sync_folder_ancestors-Trigger
  -- (unbedingt, fuer jeden Aufrufer -- daher hier nicht dupliziert).
  --
  -- DIE EINE STELLE (Review Runde 3): dies ist die einzige Stelle im
  -- Ordner-Trigger, die entscheidet, ob Verschieben erlaubt ist. Soll die
  -- Regel spaeter gelockert werden (z. B. weil der Design-Spec
  -- "verschieben" der Bearbeiten-Berechtigung zuordnet statt notes.manage
  -- vorzubehalten), reicht eine einzige Aenderung hier -- keine Suche durch
  -- die Datei noetig.
  if new.parent_id is distinct from old.parent_id then
    if not (
      auth.uid() = old.owner_id
      or (old.scope = 'company' and public.has_permission('notes.manage'))
    ) then
      raise exception 'notes: Ordner darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben werden';
    end if;

    if new.parent_id is not null and notes.folder_permission(new.parent_id) <> 'write' then
      raise exception 'notes: Zielordner beim Verschieben erfordert Schreibrecht';
    end if;

    -- Befund L2 aus Runde 6 (Verschieben mit fremden Inhalten) ist mit dem
    -- Produktentscheid vom 2026-08-04 ENTFALLEN: der Ordner bestimmt ueber
    -- seine Inhalte, Inhalte folgen ihrem Ordner. Wer seinen eigenen Ordner
    -- in einen breiter freigegebenen Baum haengt, weitet die Reichweite der
    -- darin liegenden fremden Notizen -- und genau das ist gewollt (wer seine
    -- Notiz in einen fremden Ordner legt, uebergibt deren Sichtbarkeit an
    -- dessen Eigentuemer). Die VERSCHIEBE-AUTORITAET oben bleibt unveraendert:
    -- nur Eigentuemer oder notes.manage im Unternehmensbereich.
    --
    -- Was NICHT gewollt ist und deshalb hier bleibt (Runde 7, Befund F1):
    -- ein Wechsel des Bereichs im selben Befehl. Diese Sperre leistet genau
    -- eines -- sie verhindert, dass EIN Befehl gleichzeitig verschiebt und den
    -- Bereich wechselt. Sie schliesst die Aneignung fremder Inhalte NICHT fuer
    -- sich allein; das tun erst die beiden Regeln aus Runde 8: das
    -- notes.manage-Ziel muss im Unternehmensbereich liegen (direkt darunter),
    -- und privat stellen kann nur, wem alles im Teilbaum gehoert (Invariante
    -- im scope-Zweig weiter oben).
    if new.scope is distinct from old.scope then
      raise exception 'notes: Bereichswechsel und Verschieben duerfen nicht im selben Schritt geschehen -- zuerst den Bereich aendern, dann verschieben';
    end if;

    -- Regel 1 (Runde 8): stuetzt sich die Verschiebe-Autoritaet auf
    -- notes.manage statt auf Eigentum, muss das ZIEL im Unternehmensbereich
    -- liegen. notes.manage ist eine Vollmacht fuer den Unternehmensbereich --
    -- sie endet an dessen Grenze und darf nichts dorthin bewegen, wo sie
    -- selbst nicht mehr gilt. Ein Ziel von null (Wurzel) ist unbedenklich:
    -- der Ordner behaelt dabei seinen eigenen (Unternehmens-)Bereich.
    if auth.uid() is distinct from old.owner_id
       and new.parent_id is not null
       and not exists (
         select 1 from notes.folders p
          where p.id = new.parent_id
            and p.tenant_id = new.tenant_id
            and p.scope = 'company'
       ) then
      raise exception 'notes: per notes.manage darf nur innerhalb des Unternehmensbereichs verschoben werden -- der Zielordner liegt nicht im Unternehmensbereich';
    end if;
  end if;

  return new;
end;
$$;

-- WHEN-Klausel (Review Runde 2, offener Punkt 4): der Trigger soll nur bei
-- tatsaechlicher Aenderung der geschuetzten Spalten ueberhaupt in PL/pgSQL
-- einsteigen, nicht bei jedem gewoehnlichen Update (z. B. Titel/Inhalt).
--
-- ancestor_ids und id ergaenzt (Review Runde 4). Ohne ancestor_ids hier war
-- die gesamte Verschiebe-Autoritaet aus Runde 2 umgehbar: wer parent_id nicht
-- anfasst, sondern direkt ancestor_ids setzt, loeste den Trigger schlicht nicht
-- aus. Die WHEN-Klausel wird fuer jede Zeile mit dem vom AUFRUFER gelieferten
-- NEW ausgewertet (dieser Trigger laeuft alphabetisch vor
-- sync_ancestors_notes_folders, der ancestor_ids erst danach neu berechnet) --
-- deshalb ist sie hier trennscharf: sie ist bei einem echten Verschieben und
-- bei Task 1s Reindex-Kaskade fuer ancestor_ids false und nur bei einer
-- aufrufer-initiierten Aenderung true.
drop trigger if exists guard_notes_folders_identity on notes.folders;
create trigger guard_notes_folders_identity
before update on notes.folders
for each row
when (
  old.owner_id is distinct from new.owner_id
  or old.scope is distinct from new.scope
  or old.tenant_id is distinct from new.tenant_id
  or old.parent_id is distinct from new.parent_id
  or old.ancestor_ids is distinct from new.ancestor_ids
  or old.id is distinct from new.id
  or old.deleted_at is distinct from new.deleted_at
)
execute function notes.guard_folder_identity_columns();

-- Gleicher Schutz fuer Notizen: owner_id/tenant_id nicht ueber den normalen
-- Update-Pfad aenderbar, ausser durch den aktuellen Eigentuemer selbst.
-- Notizen haben keine eigene scope-Spalte (ihr Bereich kommt vom Ordner),
-- aber folder_id IST die Verschiebe-Spalte einer Notiz (das Gegenstueck zu
-- parent_id bei Ordnern) -- notes.effective_permission leitet die
-- Reichweite einer Notiz aus den Vorfahren IHRES AKTUELLEN Ordners ab
-- (folders.ancestor_ids || folders.id). Und inherit_shares entscheidet, ob
-- diese Vererbung ueberhaupt greift -- beides also audience-aendernde
-- Spalten, genau wie parent_id bei Ordnern (Review Runde 3, KRITISCH +
-- IMPORTANT).
create or replace function notes.guard_note_identity_columns()
returns trigger
language plpgsql
as $$
declare
  -- DIE EINE STELLE (Review Runde 3): einzige Berechnung der Autoritaet
  -- fuer audience-aendernde Aenderungen an einer Notiz (Verschieben per
  -- folder_id, Vererbung per inherit_shares). Eigentuemer-Uebertragung
  -- (owner_id) bleibt bewusst separat und strenger (nur der Eigentuemer,
  -- kein notes.manage-Zweig, siehe Runde 1) -- diese Variable betrifft nur
  -- die beiden audience-Spalten. Soll die Regel spaeter gelockert werden
  -- (z. B. weil der Design-Spec "verschieben" der Bearbeiten-Berechtigung
  -- statt notes.manage zuordnet), reicht eine Aenderung an dieser einen
  -- Stelle.
  v_may_change_audience boolean;
begin
  -- Gleicher, einzig sanktionierter Bypass wie bei Ordnern -- siehe dort
  -- (inkl. auth.uid() is null, Review Runde 3, opportunistischer Punkt).
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  -- Interner Wartungsmodus (Runde 6, in Runde 7 zeilenbezogen gemacht -- siehe
  -- notes.is_internal_maintenance): die Rettung fremder Inhalte vor dem
  -- Loeschen eines Ordners muss fremde Zeilen umhaengen, waehrend auth.uid()
  -- der Loeschende bleibt. Gilt nur fuer die ausdruecklich benannte Zeile.
  if notes.is_internal_maintenance(new.id) then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id einer Notiz ist unveraenderlich';
  end if;

  -- Eigener Sweep (Review Runde 4), gleiche Begruendung wie beim Ordner:
  -- notes.shares.target_id hat keinen Fremdschluessel; eine umschreibbare id
  -- wuerde erlauben, eine fremde Notiz unter eine verwaiste, breit
  -- freigegebene id zu ziehen. Postgres blockt das derzeit schon als
  -- Nebeneffekt (SELECT-Policy wird bei UPDATE zusaetzlich als WITH CHECK auf
  -- die neue Zeile angewandt, effective_permission(neue id) = 'none') -- das
  -- ist aber kein ausgesprochener Schutz, deshalb hier explizit.
  if new.id is distinct from old.id then
    raise exception 'notes: id einer Notiz ist unveraenderlich';
  end if;

  if new.owner_id is distinct from old.owner_id
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf eine Notiz uebertragen';
  end if;

  -- Befund S4 (Runde 7), Notiz-Seite: gleiche Autoritaet wie notes_notes_delete.
  if new.deleted_at is distinct from old.deleted_at
     and not (
       auth.uid() = old.owner_id
       or (public.has_permission('notes.manage') and notes.effective_permission(old.id) = 'write')
     ) then
    raise exception 'notes: eine Notiz in den Papierkorb legen oder daraus zurueckholen darf nur der Eigentuemer oder notes.manage (Unternehmensbereich)';
  end if;

  if new.folder_id is distinct from old.folder_id
     or new.inherit_shares is distinct from old.inherit_shares then
    v_may_change_audience := (
      auth.uid() = old.owner_id
      or (
        public.has_permission('notes.manage')
        and exists (
          select 1 from notes.folders f
           where f.id = old.folder_id
             and f.scope = 'company'
        )
      )
    );

    if not v_may_change_audience then
      raise exception 'notes: Notiz darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben oder in der Freigaben-Vererbung umgeschaltet werden';
    end if;

    if new.folder_id is distinct from old.folder_id
       and notes.folder_permission(new.folder_id) <> 'write' then
      raise exception 'notes: Zielordner beim Verschieben einer Notiz erfordert Schreibrecht';
    end if;

    -- KRITISCH (Runde 8, Befund N1): das Gegenstueck zur Ordner-Regel. Eine
    -- Notiz hat keine eigene scope-Spalte, ihr Bereich ist der ihres Ordners --
    -- deshalb gab es hier bisher nichts, was das Ziel einschraenkte. Die
    -- Autoritaet oben (v_may_change_audience) prueft nur den AKTUELLEN Ordner
    -- der Notiz; ein notes.manage-Inhaber konnte eine fremde Unternehmensnotiz
    -- damit in EINEM Befehl in seinen EIGENEN persoenlichen Ordner ziehen und
    -- sie dort ueber dessen Freigaben beliebig weit oeffnen.
    --
    -- Regel 1, Notizseite: stuetzt sich die Autoritaet auf notes.manage statt
    -- auf Eigentum, muss der ZIELORDNER im Unternehmensbereich liegen.
    if new.folder_id is distinct from old.folder_id
       and auth.uid() is distinct from old.owner_id
       and not exists (
         select 1 from notes.folders f
          where f.id = new.folder_id
            and f.tenant_id = new.tenant_id
            and f.scope = 'company'
       ) then
      raise exception 'notes: per notes.manage darf eine Notiz nur innerhalb des Unternehmensbereichs verschoben werden -- der Zielordner liegt nicht im Unternehmensbereich';
    end if;
  end if;

  return new;
end;
$$;

-- WHEN-Klausel: notes.notes hat keine scope-Spalte, aber folder_id
-- (Verschieben) und inherit_shares (Vererbungs-Umschaltung) sind ebenfalls
-- audience-aendernd und muessen den Trigger ausloesen (Review Runde 3).
drop trigger if exists guard_notes_notes_identity on notes.notes;
create trigger guard_notes_notes_identity
before update on notes.notes
for each row
when (
  old.owner_id is distinct from new.owner_id
  or old.tenant_id is distinct from new.tenant_id
  or old.folder_id is distinct from new.folder_id
  or old.inherit_shares is distinct from new.inherit_shares
  or old.id is distinct from new.id
  or old.deleted_at is distinct from new.deleted_at
)
execute function notes.guard_note_identity_columns();

-- ─────────────────────────────────────────────────────
-- Runde 9: Identitaetsspalten von notes.note_attachments
-- ─────────────────────────────────────────────────────
-- Befund aus Runde 9: die Aufteilung der frueheren "for all"-Policy war
-- strukturell vollstaendig, aber die verbliebene UPDATE-Policy prueft
-- effective_permission(note_id) -- und note_id war veraenderlich. Ein blosser
-- Bearbeiter konnte die Anhaenge einer fremden Notiz damit in zwei Schritten
-- vernichten: erst auf die EIGENE Notiz umhaengen (dort ist er Eigentuemer),
-- dann loeschen. Genau die Zerstoerung, die N3 schliessen sollte.
--
-- note_id ist bei einem Anhang eine IDENTITAETSSPALTE, keine Inhaltsspalte --
-- das Gegenstueck zu folder_id bei einer Notiz. Einen Anhang von seiner Notiz
-- zu loesen ist von seinem Loeschen nicht zu unterscheiden.
--
-- ENTSCHEIDUNG: note_id ist UNVERAENDERLICH, auch fuer den Eigentuemer beider
-- Notizen. Der Anhang liesse sich sonst nur mit einer zweiten
-- Autoritaetspruefung sicher umhaengen (Loesch-Autoritaet an der Quelle,
-- Schreibrecht am Ziel), und das fuer einen Anwendungsfall, den es in Stufe 1
-- gar nicht gibt: die Oberflaeche kennt kein "Anhang verschieben". Wer eine
-- Datei an einer anderen Notiz braucht, haengt sie dort an und loescht sie
-- hier -- beides mit den bereits geprueften Rechten. Restriktiv per Default,
-- und jederzeit lockerbar, ohne dass etwas Bestehendes daran haengt.
--
-- notes.note_versions braucht das nicht: die Tabelle hat gar keine
-- UPDATE-Policy, Versionen sind unveraenderlich (Selbstreview Runde 1).
create or replace function notes.guard_note_attachment_identity_columns()
returns trigger
language plpgsql
as $$
begin
  -- Nur der Migrations-/Seed-Bypass, bewusst OHNE den zeilenbezogenen
  -- Wartungsmodus: keine interne Funktion dieser Migration fasst Anhaenge an,
  -- und ein Bypass fuer einen Pfad, den es nicht gibt, ist nur Angriffsflaeche.
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.note_id is distinct from old.note_id then
    raise exception 'notes: ein Anhang kann nicht auf eine andere Notiz umgehaengt werden -- an der Zielnotiz neu anhaengen und hier loeschen';
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id eines Anhangs ist unveraenderlich';
  end if;

  if new.id is distinct from old.id then
    raise exception 'notes: id eines Anhangs ist unveraenderlich';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_notes_note_attachments_identity on notes.note_attachments;
create trigger guard_notes_note_attachments_identity
before update on notes.note_attachments
for each row
when (
  old.note_id is distinct from new.note_id
  or old.tenant_id is distinct from new.tenant_id
  or old.id is distinct from new.id
)
execute function notes.guard_note_attachment_identity_columns();

-- ─────────────────────────────────────────────────────
-- Runde 5: verwaiste Freigaben und unvollstaendige Kaskade
-- ─────────────────────────────────────────────────────
-- (b) Eine Freigabe, deren Ziel geloescht wurde, war bisher unsterblich UND
-- weiterhin wirksam: notes.can_administer_share_target liefert fuer ein nicht
-- mehr existierendes Ziel false, also verbot notes_shares_write auch das
-- LOESCHEN der Zeile ("delete ... where target_id = <geloescht>" meldete unter
-- RLS DELETE 0). Gleichzeitig passte die Zeile weiterhin auf jede
-- Vorfahrenkette, die die tote id noch enthielt. Zwei Massnahmen:
--
--   1. Die Freigaben verschwinden mit ihrem Ziel (dieser Trigger). Weil
--      notes.shares.target_id polymorph ist, ist ein Fremdschluessel mit
--      "on delete cascade" nicht moeglich -- der Trigger ist der direkte
--      Ersatz dafuer und deckt auch die von Task 1s FK-Kaskade mitgeloeschten
--      Unterordner/Notizen ab, weil deren eigene AFTER-DELETE-Trigger
--      ihrerseits feuern.
--   2. Falls doch je eine verwaiste Zeile existiert (Altbestand aus der Zeit
--      vor dieser Migration), darf sie jeder Angehoerige des Mandanten
--      entfernen -- siehe Policy notes_shares_delete_orphan weiter unten.
--      Das Loeschen einer Freigabe kann Reichweite nur verkleinern, nie
--      vergroessern, ist also gefahrlos.
--
-- SECURITY DEFINER ist noetig: der Trigger laeuft sonst mit der RLS des
-- Loeschenden, und genau die verbietet das Aufraeumen (siehe oben).
create or replace function notes.delete_shares_for_deleted_target()
returns trigger
language plpgsql
security definer
set search_path = notes, public, pg_temp
as $$
begin
  delete from notes.shares s
   where s.tenant_id = old.tenant_id
     and s.target_type = tg_argv[0]
     and s.target_id = old.id;
  return null;
end;
$$;

drop trigger if exists cleanup_shares_notes_folders on notes.folders;
create trigger cleanup_shares_notes_folders
after delete on notes.folders
for each row execute function notes.delete_shares_for_deleted_target('folder');

drop trigger if exists cleanup_shares_notes_notes on notes.notes;
create trigger cleanup_shares_notes_notes
after delete on notes.notes
for each row execute function notes.delete_shares_for_deleted_target('note');

-- Einmalige Bereinigung fuer Altbestand (idempotent, laeuft bei jedem
-- erneuten Einspielen dieser Migration folgenlos durch, wenn nichts verwaist
-- ist). Ab hier kann per Trigger keine neue verwaiste Zeile mehr entstehen.
-- Bewusst OHNE notes.share_target_exists: die Funktion filtert seit Runde 6
-- auf public.current_tenant_id(), und im Migrationskontext ist kein Mandant
-- gesetzt. Hier wird die Zugehoerigkeit deshalb direkt ueber s.tenant_id
-- korreliert -- das raeumt jeden Mandanten korrekt auf.
delete from notes.shares s
 where (s.target_type = 'folder'
        and not exists (select 1 from notes.folders f
                         where f.id = s.target_id and f.tenant_id = s.tenant_id))
    or (s.target_type = 'note'
        and not exists (select 1 from notes.notes n
                         where n.id = s.target_id and n.tenant_id = s.tenant_id));

-- (c) Task 1s notes.reindex_folder_descendants() ist NICHT security definer
-- und laeuft daher unter der RLS des Verschiebenden. Ihre Kaskade
-- ("update notes.folders child set parent_id = child.parent_id") wurde von
-- notes_folders_update.USING gefiltert: Nachfahren, auf die der Verschiebende
-- kein 'write' hat (typisch: Unterordner, die einer ANDEREN Person gehoeren),
-- wurden still uebersprungen. Ergebnis war eine veraltete Vorfahrenkette --
-- eine Kette, die auf einen Ordner zeigt, der gar kein Vorfahr mehr ist. Das
-- ist nicht nur ein verpasstes Verengen: der Eigentuemer jenes alten Ordners
-- konnte dessen Freigabe spaeter von read auf write hochstufen und damit
-- Schreibrecht auf voellig fremde Inhalte verteilen, und nach dem Loeschen des
-- alten Ordners konnte ein beliebiger Dritter eine neue Zeile unter dessen
-- toter id anlegen und sich selbst freigeben (Review Runde 5, Widening 1+2).
--
-- Diese Migration ersetzt die Funktion (Task 1s Datei bleibt unangetastet;
-- bei einem Neuaufbau laeuft 20260801100000 zuerst, diese Fassung gewinnt
-- danach). Aenderungen gegenueber Task 1:
--   * security definer + gepinnter search_path -- die Kaskade erreicht damit
--     JEDEN echten Nachfahren, unabhaengig von den Rechten des Verschiebenden.
--   * zusaetzlicher Mandantenfilter.
-- Warum das kein neuer Bypass ist: die Funktion schreibt ausschliesslich
-- "parent_id = child.parent_id" (ein Selbstzuweisen, das nur den
-- BEFORE-Trigger sync_folder_ancestors ausloest und dadurch ancestor_ids neu
-- berechnen laesst) und beschraenkt sich per "child.ancestor_ids @>
-- array[new.id]" auf echte Nachfahren des gerade verschobenen Knotens im
-- selben Mandanten. Sie kann keine andere Spalte, keine andere Zeile und
-- keinen anderen Mandanten beruehren, und die Autoritaetspruefung fuer das
-- Verschieben selbst bleibt unveraendert in
-- notes.guard_folder_identity_columns().
create or replace function notes.reindex_folder_descendants()
returns trigger
language plpgsql
security definer
set search_path = notes, public, pg_temp
as $$
begin
  if new.ancestor_ids is distinct from old.ancestor_ids then
    -- Containment-Form (@>) statt any(): kann idx_notes_folders_ancestors
    -- (GIN) nutzen, any() erzwingt einen Seq Scan ueber notes.folders.
    update notes.folders child
       set parent_id = child.parent_id
     where child.tenant_id = new.tenant_id
       and child.ancestor_ids @> array[new.id];
  end if;
  return null;
end;
$$;

comment on function notes.reindex_folder_descendants() is
  'Zieht die Vorfahrenketten eines verschobenen Teilbaums nach. security definer, damit die Kaskade jeden echten Nachfahren erreicht und keine veraltete Kette zurueckbleibt (Review Runde 5).';

-- ─────────────────────────────────────────────────────
-- Runde 6, Befund L1: Bereichswechsel kaskadieren
-- ─────────────────────────────────────────────────────
-- Task 1s sync_folder_ancestors feuert nur fuer die Zeile, die tatsaechlich
-- geaendert wurde. Stellte ein Eigentuemer seinen Wurzelordner von 'company'
-- auf 'personal' um, blieben die Unterordner auf 'company' stehen (ihre
-- ancestor_ids aendern sich dabei nicht, also lief auch
-- reindex_folder_descendants nicht). Ergebnis: ein Ordner mit
-- scope = 'company' INNERHALB eines persoenlich gewordenen Baums -- und damit
-- folder_permission = 'write' fuer jeden notes.manage-Inhaber, obwohl der
-- Eigentuemer den Baum gerade privat gestellt hat. Das verletzt die erste
-- Grundregel (notes.manage erreicht nie fremde persoenliche Inhalte) mit
-- einem einzigen gewoehnlichen UPDATE.
--
-- Gewaehlte Loesung: den Bereich nach unten durchreichen (statt einen
-- Bereichswechsel bei vorhandenen Unterordnern abzulehnen -- das haette den
-- normalen Fall "ich stelle meinen Baum privat" unbenutzbar gemacht). Die
-- Autoritaet fuer die Aenderung bleibt unveraendert: Eigentuemer, oder
-- notes.manage im Unternehmensbereich; die Kaskade selbst trifft keine
-- Rechteentscheidung, sie stellt nur Konsistenz her.
--
-- Bewusst NUR die direkten Kinder: jedes Kind loest den Trigger erneut aus und
-- traegt den Bereich damit Ebene fuer Ebene weiter. Ein einziges UPDATE ueber
-- den ganzen Teilbaum waere unzuverlaessig, weil Task 1s
-- sync_folder_ancestors fuer jedes Enkelkind den Bereich seines Elternordners
-- prueft und der innerhalb DESSELBEN Befehls noch der alte sein kann.
-- security definer, damit auch Unterordner ANDERER Eigentuemer nachgezogen
-- werden; der Identitaets-Trigger laesst das ueber den Nachzug-Zweig zu
-- (neuer Bereich = Bereich des Elternordners).
--
-- Grenzfall, bewusst fail-closed: ein Unterordner ohne owner_id kann nicht
-- 'personal' werden (Check-Constraint notes_folders_personal_needs_owner aus
-- Task 1). Der gesamte Bereichswechsel scheitert dann mit dieser Meldung --
-- lieber eine abgelehnte Aenderung als ein halb privatisierter Baum. Seit
-- Runde 6 vergibt die Insert-Policy ohnehin nie mehr owner_id = null.
create or replace function notes.cascade_folder_scope()
returns trigger
language plpgsql
security definer
set search_path = notes, public, pg_temp
as $$
declare
  v_name text;
begin
  if new.scope is distinct from old.scope then
    -- Runde 7 (S5): frueher schlug hier die rohe Check-Constraint
    -- notes_folders_personal_needs_owner durch -- eine Meldung, mit der in der
    -- Oberflaeche niemand etwas anfangen kann. In der Praxis erreichbar, weil
    -- notes.folders.owner_id per "on delete set null" am Profil haengt: wird
    -- ein Profil geloescht, bleiben eigentuemerlose Ordner zurueck.
    if new.scope = 'personal' then
      select child.name into v_name
        from notes.folders child
       where child.parent_id = new.id
         and child.tenant_id = new.tenant_id
         and child.owner_id is null
       limit 1;
      if v_name is not null then
        raise exception 'notes: Bereichswechsel nach persoenlich nicht moeglich -- der Unterordner "%" hat keinen Eigentuemer. Bitte dem Unterordner zuerst einen Eigentuemer zuweisen und den Bereich danach erneut umstellen.', v_name;
      end if;
    end if;

    update notes.folders child
       set scope = new.scope
     where child.parent_id = new.id
       and child.tenant_id = new.tenant_id
       and child.scope is distinct from new.scope;
  end if;
  return null;
end;
$$;

comment on function notes.cascade_folder_scope() is
  'Reicht einen Bereichswechsel an die Unterordner weiter, damit kein Nachfahre in einem privatisierten Baum auf company stehen bleibt (Review Runde 6, Befund L1).';

drop trigger if exists cascade_scope_notes_folders on notes.folders;
create trigger cascade_scope_notes_folders
after update of scope on notes.folders
for each row execute function notes.cascade_folder_scope();

-- ─────────────────────────────────────────────────────
-- Runde 6, Produktentscheid: fremde Inhalte ueberleben das Loeschen
-- ─────────────────────────────────────────────────────
-- Task 1 haengt notes.folders.parent_id und notes.notes.folder_id mit
-- "on delete cascade" am Ordner. Wer einen Ordner loescht, vernichtete damit
-- auch Unterordner und Notizen ANDERER Personen -- an notes_notes_delete
-- vorbei und ohne jede manage-Berechtigung. Der Projektinhaber hat
-- entschieden: fremde Inhalte ueberleben.
--
-- Mechanismus (ohne Aenderung an Task 1s Fremdschluesseln): ein
-- BEFORE-DELETE-Trigger loest fremde Inhalte aus dem Teilbaum heraus, BEVOR
-- die Fremdschluessel-Kaskade sie erreicht. Reihenfolge stimmt, weil
-- BEFORE-DELETE-Trigger einer Zeile vor den AFTER-DELETE-Trigger laufen, die
-- die Kaskade ausloesen. Da die Kaskade jede Ebene einzeln loescht, feuert
-- dieser Trigger auf jeder Ebene erneut -- die Rettung ist dadurch rekursiv,
-- obwohl sie nur direkte Kinder betrachtet.
--
-- Wohin die geretteten Inhalte gehen:
--   * Fremde NOTIZEN wandern in den Rettungsordner IHRES EIGENEN Eigentuemers
--     ("Aus geloeschten Ordnern", persoenlich, wird bei Bedarf angelegt) und
--     werden dort mit deleted_at markiert -- sie liegen also im Papierkorb
--     ihres Eigentuemers (Task 13) und bleiben wiederherstellbar.
--   * Fremde UNTERORDNER werden zur Wurzel gemacht (parent_id = null) und
--     ebenfalls mit deleted_at markiert. Ihr Bereich bleibt unveraendert, ihr
--     Teilbaum haengt unveraendert daran -- deshalb kein Umhaengen unter den
--     Rettungsordner: das wuerde einen Bereichswechsel des gesamten fremden
--     Teilbaums erzwingen.
--   * Eigene Inhalte des Loeschenden werden weiterhin mitgeloescht (Stufe 1;
--     Task 13 macht das Loeschen insgesamt zu einem Papierkorb-Vorgang).
--
-- Bei vertrauenswuerdigen Aufrufern (auth.uid() is null -- Migrationen,
-- Seeds, service_role) bleibt die alte Kaskade unveraendert, damit Aufraeumen
-- und Fixtures weiterhin moeglich sind.
create or replace function notes.ensure_rescue_folder(p_tenant_id uuid, p_owner_id uuid)
returns uuid
language plpgsql
security definer
set search_path = notes, public, pg_temp
as $$
declare
  v_id uuid;
begin
  -- Befund F2 (Runde 7): die Funktion ist security definer und nahm Mandant
  -- und Eigentuemer als Parameter -- ohne GRANT-Steuerung war sie fuer PUBLIC
  -- aufrufbar und damit ein mandantenuebergreifendes Schreibprimitiv (ein
  -- gewoehnlicher Benutzer legte damit eine Zeile in einem FREMDEN Mandanten
  -- an). Zwei unabhaengige Riegel: der EXECUTE-Entzug am Dateiende UND diese
  -- beiden Pruefungen, damit ein spaeter versehentlich erteiltes GRANT die
  -- Luecke nicht wieder oeffnet.
  if current_user <> (
       select pg_catalog.pg_get_userbyid(c.relowner)
         from pg_catalog.pg_class c
        where c.oid = 'notes.folders'::regclass) then
    raise exception 'notes: notes.ensure_rescue_folder ist keine oeffentlich aufrufbare Funktion';
  end if;

  if not exists (
       select 1 from public.profiles pr
        where pr.id = p_owner_id
          and pr.tenant_id = p_tenant_id) then
    raise exception 'notes: Auffangordner nur fuer ein Profil desselben Mandanten';
  end if;

  select f.id into v_id
    from notes.folders f
   where f.tenant_id = p_tenant_id
     and f.owner_id = p_owner_id
     and f.parent_id is null
     and f.scope = 'personal'
     and f.name = 'Aus geloeschten Ordnern'
   limit 1;

  if v_id is null then
    insert into notes.folders (tenant_id, parent_id, scope, owner_id, name)
         values (p_tenant_id, null, 'personal', p_owner_id, 'Aus geloeschten Ordnern')
      returning id into v_id;
  end if;

  return v_id;
end;
$$;

comment on function notes.ensure_rescue_folder(uuid, uuid) is
  'Persoenlicher Auffangordner einer Person fuer Inhalte, deren Ordner von jemand anderem geloescht wurde (Review Runde 6, Produktentscheid).';

create or replace function notes.rescue_foreign_content_before_folder_delete()
returns trigger
language plpgsql
security definer
set search_path = notes, public, pg_temp
as $$
declare
  v_actor  uuid := auth.uid();
  v_rescue uuid;
  v_ids    text;
  r        record;
begin
  if v_actor is null then
    return old;
  end if;

  -- Fremde Unterordner aus dem Teilbaum herausloesen, bevor die
  -- Fremdschluessel-Kaskade sie erreicht. Der Wartungsmodus wird nur fuer
  -- genau diese Zeilen geoeffnet (Runde 7, Befund F4) und danach sofort
  -- wieder geschlossen.
  select string_agg(f.id::text, ',') into v_ids
    from notes.folders f
   where f.parent_id = old.id
     and f.tenant_id = old.tenant_id
     and f.owner_id is distinct from v_actor;

  if v_ids is not null then
    perform set_config('notes.maintenance_rows', v_ids, true);
    update notes.folders child
       set parent_id  = null,
           deleted_at = coalesce(child.deleted_at, now())
     where child.parent_id = old.id
       and child.tenant_id = old.tenant_id
       and child.owner_id is distinct from v_actor;
    perform set_config('notes.maintenance_rows', '', true);
  end if;

  -- Fremde Notizen in diesem Ordner in den Auffangordner ihres eigenen
  -- Eigentuemers verschieben und dort als geloescht markieren.
  for r in
    select n.id, n.owner_id
      from notes.notes n
     where n.folder_id = old.id
       and n.tenant_id = old.tenant_id
       and n.owner_id is distinct from v_actor
  loop
    v_rescue := notes.ensure_rescue_folder(old.tenant_id, r.owner_id);
    perform set_config('notes.maintenance_rows', r.id::text, true);
    update notes.notes
       set folder_id  = v_rescue,
           deleted_at = coalesce(deleted_at, now())
     where id = r.id;
    perform set_config('notes.maintenance_rows', '', true);
  end loop;

  return old;
end;
$$;

comment on function notes.rescue_foreign_content_before_folder_delete() is
  'Rettet fremde Unterordner und Notizen aus einem zu loeschenden Ordner, bevor die Fremdschluessel-Kaskade sie vernichtet (Review Runde 6, Produktentscheid).';

drop trigger if exists rescue_foreign_content_notes_folders on notes.folders;
create trigger rescue_foreign_content_notes_folders
before delete on notes.folders
for each row execute function notes.rescue_foreign_content_before_folder_delete();

-- ─────────────────────────────────────────────────────
-- Policies
-- ─────────────────────────────────────────────────────
alter table notes.folders           enable row level security;
alter table notes.notes             enable row level security;
alter table notes.note_versions     enable row level security;
alter table notes.shares            enable row level security;
alter table notes.note_links        enable row level security;
alter table notes.note_attachments  enable row level security;
alter table notes.tags              enable row level security;
alter table notes.favorites         enable row level security;
alter table notes.recent_views      enable row level security;

-- Ordner
drop policy if exists notes_folders_select on notes.folders;
-- Der Zweig "owner_id = auth.uid()" (Runde 6, Befund L3) ist fachlich ein
-- No-op -- notes.folder_permission liefert dem Eigentuemer ohnehin 'write' --
-- und trotzdem zwingend: Postgres wendet die SELECT-Policy bei
-- "insert ... returning" auf die zurueckgegebene Zeile an, und
-- folder_permission ist stable, liest also einen Snapshot, in dem die eben
-- eingefuegte Zeile noch nicht existiert -> 'none' -> 42501. Ohne diesen
-- Zweig scheitert jedes INSERT mit RETURNING (und jedes PostgREST
-- "Prefer: return=representation"), waehrend dasselbe INSERT ohne RETURNING
-- gelingt. Der Zweig beantwortet die Frage ohne Kettenabfrage: die eigenen
-- Zeilen darf man immer sehen.
create policy notes_folders_select on notes.folders
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and (owner_id = auth.uid()
              or notes.folder_permission(id) <> 'none'));

-- owner_id ist entweder leer oder der Ersteller selbst (nie eine fremde
-- Person) -- egal ueber welchen Zweig der Ordner angelegt wird. Ein
-- Unterordner muss ausserdem denselben Bereich wie sein Elternordner haben;
-- das steht hier explizit in der Policy, nicht nur im Zyklusschutz-Trigger
-- aus Task 1 (der das nur als Nebeneffekt durchsetzt).
-- Zusaetzlich (Review Runde 5, Enabler (a)): der Aufrufer darf den
-- Primaerschluessel bisher frei waehlen. Eine id, auf die bereits eine
-- Freigabe zeigt oder die bereits in einer Vorfahrenkette steht, darf damit
-- nicht neu belegt werden -- sonst erbt die neue Zeile die Reichweite eines
-- laengst geloeschten Ordners (Phantom-Vorfahr). Die Pruefung laeuft ueber
-- eine security-definer-Funktion, weil ein "not exists (...)" direkt in der
-- Policy selbst RLS-gefiltert waere und der Angreifer die entscheidenden
-- Zeilen gerade nicht sehen kann.
drop policy if exists notes_folders_insert on notes.folders;
create policy notes_folders_insert on notes.folders
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              -- Runde 6 (opportunistisch): owner_id MUSS gesetzt sein. Vorher
              -- durfte ein Inhaber einer write-Freigabe einen Unterordner
              -- ohne Eigentuemer anlegen -- eine Zeile, die anschliessend nur
              -- notes.manage loeschen oder freigeben konnte.
              and owner_id = auth.uid()
              and not notes.target_id_already_referenced('folder', notes.folders.id)
              and (
                (
                  parent_id is null
                  and (
                    (scope = 'personal' and owner_id = auth.uid())
                    or (scope = 'company' and public.has_permission('notes.manage'))
                  )
                )
                or (
                  parent_id is not null
                  and notes.folder_permission(parent_id) = 'write'
                  -- Wichtig: "notes.folders.parent_id"/"notes.folders.scope" hier
                  -- ausdruecklich ueber den Tabellennamen qualifizieren. Ein
                  -- unqualifiziertes parent_id/scope innerhalb der Subquery
                  -- bindet sonst an die eigenen Spalten von "p" (gleicher
                  -- Tabellentyp!) statt an die neue Zeile -- Postgres loest
                  -- das lautlos zu p.parent_id/p.scope auf (siehe
                  -- pg_get_expr(polwithcheck, ...) zur Kontrolle), wodurch die
                  -- Pruefung zu "p ist ihr eigener Elternordner" entartet und
                  -- fast immer false liefert. Mit qualifiziertem Zugriff wird
                  -- tatsaechlich die neue Zeile mit ihrem Elternordner
                  -- verglichen.
                  and exists (
                    select 1 from notes.folders p
                     where p.id = notes.folders.parent_id
                       and p.tenant_id = public.current_tenant_id()
                       and p.scope = notes.folders.scope
                  )
                )
              ));

drop policy if exists notes_folders_update on notes.folders;
create policy notes_folders_update on notes.folders
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.folder_permission(id) = 'write')
  with check (tenant_id = public.current_tenant_id());

drop policy if exists notes_folders_delete on notes.folders;
create policy notes_folders_delete on notes.folders
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and (owner_id = auth.uid()
              or (scope = 'company' and public.has_permission('notes.manage'))));

-- Notizen
drop policy if exists notes_notes_select on notes.notes;
-- Gleicher Zweig und gleicher Grund wie bei notes_folders_select (Runde 6,
-- Befund L3): ohne ihn ist "insert into notes.notes ... returning id" unter
-- RLS nicht moeglich, obwohl Task 8/9/10 die neue id brauchen.
create policy notes_notes_select on notes.notes
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and (owner_id = auth.uid()
              or notes.effective_permission(id) <> 'none'));

-- Gleiche Sperre wie beim Ordner (Review Runde 5): eine Notiz-id, auf die
-- bereits eine Freigabe zeigt, darf nicht neu belegt werden.
drop policy if exists notes_notes_insert on notes.notes;
create policy notes_notes_insert on notes.notes
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and owner_id = auth.uid()
              and not notes.target_id_already_referenced('note', notes.notes.id)
              and notes.folder_permission(folder_id) = 'write');

drop policy if exists notes_notes_update on notes.notes;
create policy notes_notes_update on notes.notes
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(id) = 'write')
  with check (tenant_id = public.current_tenant_id());

-- notes.manage darf nur loeschen, was effektiv 'write' ist -- fuer
-- persoenliche Notizen ohne passende Freigabe liefert effective_permission
-- 'none', der manage-Zweig greift also nie in den persoenlichen Bereich
-- einer fremden Person (auch nicht bei einer nur lesenden Freigabe).
drop policy if exists notes_notes_delete on notes.notes;
create policy notes_notes_delete on notes.notes
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and (owner_id = auth.uid()
              or (public.has_permission('notes.manage') and notes.effective_permission(id) = 'write')));

-- Versionen: lesen wer die Notiz lesen darf, schreiben wer sie schreiben darf.
drop policy if exists notes_note_versions_select on notes.note_versions;
create policy notes_note_versions_select on notes.note_versions
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(note_id) <> 'none');

drop policy if exists notes_note_versions_insert on notes.note_versions;
create policy notes_note_versions_insert on notes.note_versions
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and notes.effective_permission(note_id) = 'write');

-- Befund N3 (Runde 8): Loeschen ist kein Bearbeiten -- dieselbe Regel wie fuer
-- deleted_at in Runde 7. Wer nur eine write-Freigabe haelt, darf Versionen
-- ANLEGEN (Policy darueber, unveraendert), aber nicht die Versionsgeschichte
-- einer fremden Notiz ausloeschen. Dafuer braucht es die Autoritaet, die auch
-- die Notiz selbst loeschen duerfte.
drop policy if exists notes_note_versions_delete on notes.note_versions;
create policy notes_note_versions_delete on notes.note_versions
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.can_delete_note_content(note_id));

-- Anhaenge
drop policy if exists notes_note_attachments_select on notes.note_attachments;
create policy notes_note_attachments_select on notes.note_attachments
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(note_id) <> 'none');

-- Befund N3 (Runde 8): die alte "for all"-Policy deckte auch DELETE ab, ein
-- blosser Bearbeiter konnte damit saemtliche Anhaenge einer fremden Notiz
-- vernichten. Permissive Policies verodern sich, eine zusaetzliche
-- Loesch-Policy haette also nur GEWEITET -- deshalb wird "for all" hier
-- aufgeteilt: Anlegen und Aendern bleiben beim Schreibrecht, Loeschen bekommt
-- die Autoritaet des Notiz-Loeschens.
drop policy if exists notes_note_attachments_write on notes.note_attachments;

drop policy if exists notes_note_attachments_insert on notes.note_attachments;
create policy notes_note_attachments_insert on notes.note_attachments
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and notes.effective_permission(note_id) = 'write');

drop policy if exists notes_note_attachments_update on notes.note_attachments;
create policy notes_note_attachments_update on notes.note_attachments
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(note_id) = 'write')
  with check (tenant_id = public.current_tenant_id()
              and notes.effective_permission(note_id) = 'write');

drop policy if exists notes_note_attachments_delete on notes.note_attachments;
create policy notes_note_attachments_delete on notes.note_attachments
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.can_delete_note_content(note_id));

-- Verknuepfungen
drop policy if exists notes_note_links_select on notes.note_links;
create policy notes_note_links_select on notes.note_links
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(note_id) <> 'none');

drop policy if exists notes_note_links_write on notes.note_links;
create policy notes_note_links_write on notes.note_links
  for all to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.effective_permission(note_id) = 'write')
  with check (tenant_id = public.current_tenant_id()
              and notes.effective_permission(note_id) = 'write');

-- Freigaben: lesen darf, wer das Ziel sieht; setzen nur Eigentuemer/notes.manage.
-- Der Zweig "Ziel existiert nicht mehr" (Review Runde 5) ist noetig, damit
-- notes_shares_delete_orphan ueberhaupt greifen kann: Postgres wendet bei
-- "delete ... where ..." die SELECT-Policy auf die gelesenen Zeilen an -- eine
-- unsichtbare Zeile wird schlicht nicht gefunden (empirisch: DELETE 0). Da
-- verwaiste Zeilen durch den AFTER-DELETE-Trigger gar nicht mehr entstehen
-- und die Migration den Altbestand einmalig raeumt, ist die zusaetzliche
-- Sichtbarkeit praktisch leer; sie zeigt ausserdem nur noch Metadaten zu
-- bereits geloeschten Inhalten und gewaehrt keinerlei Zugriff.
drop policy if exists notes_shares_select on notes.shares;
create policy notes_shares_select on notes.shares
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and (
           not notes.share_target_exists(target_type, target_id)
           or case target_type
                when 'folder' then notes.folder_permission(target_id) <> 'none'
                else notes.effective_permission(target_id) <> 'none'
              end
         ));

-- KRITISCH (Review, Runde 1): Postgres wertet USING bei INSERT nicht aus,
-- nur WITH CHECK. Die vorherige Fassung hatte in WITH CHECK nur die
-- Mandantenpruefung -- jeder authentifizierte Benutzer konnte sich damit
-- selbst eine Freigabe (auch 'write') auf beliebige Ziele im Mandanten
-- eintragen. Jetzt steht dieselbe Zielpruefung in USING und WITH CHECK,
-- ueber notes.can_administer_share_target (siehe oben). Das schliesst auch
-- die fehlende scope='company'-Bedingung im Notiz-Zweig (vorher konnte
-- notes.manage Freigaben auf persoenlichen Notizen fremder Personen
-- aendern/loeschen).
drop policy if exists notes_shares_write on notes.shares;
create policy notes_shares_write on notes.shares
  for all to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.can_administer_share_target(target_type, target_id))
  with check (tenant_id = public.current_tenant_id()
              and notes.can_administer_share_target(target_type, target_id));

-- Verwaiste Freigaben muessen entfernbar sein (Review Runde 5, Enabler (b)):
-- can_administer_share_target liefert fuer ein geloeschtes Ziel false und
-- machte die Zeile damit unloeschbar. Seit dem AFTER-DELETE-Trigger oben
-- entstehen keine neuen Waisen mehr; diese Policy ist der Riegel dagegen,
-- dass Altbestand oder ein kuenftiger Sonderweg wieder unsterbliche Zeilen
-- hinterlaesst. Sie ist ungefaehrlich, weil eine Freigabe Reichweite nur
-- gewaehrt: sie zu loeschen kann Zugriff ausschliesslich verkleinern.
-- share_target_exists ist security definer, damit eine fuer den Aufrufer
-- unsichtbare Zielzeile nicht faelschlich als "geloescht" gilt -- sonst waere
-- das hier ein Weg, fremde Freigaben zu zerstoeren.
drop policy if exists notes_shares_delete_orphan on notes.shares;
create policy notes_shares_delete_orphan on notes.shares
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and not notes.share_target_exists(target_type, target_id));

-- Schlagwort-Katalog: mandantenweit lesbar, schreiben mit notes.write.
drop policy if exists notes_tags_select on notes.tags;
create policy notes_tags_select on notes.tags
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

drop policy if exists notes_tags_write on notes.tags;
create policy notes_tags_write on notes.tags
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_permission('notes.write'))
  with check (tenant_id = public.current_tenant_id() and public.has_permission('notes.write'));

-- Favoriten und Verlauf: streng persoenlich.
drop policy if exists notes_favorites_all on notes.favorites;
create policy notes_favorites_all on notes.favorites
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid())
  with check (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists notes_recent_views_all on notes.recent_views;
create policy notes_recent_views_all on notes.recent_views
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid())
  with check (tenant_id = public.current_tenant_id() and user_id = auth.uid());
-- ─────────────────────────────────────────────────────
-- Runde 7, Befund F2: EXECUTE-Rechte auf den Funktionen
-- ─────────────────────────────────────────────────────
-- Ohne GRANT/REVOKE ist proacl NULL und damit gilt das Standardrecht: PUBLIC
-- darf ausfuehren. Bei einer security-definer-Funktion heisst das, dass jede
-- authentifizierte Sitzung sie mit selbst gewaehlten Parametern und den
-- Rechten des Eigentuemers aufrufen kann -- bei
-- notes.ensure_rescue_folder(tenant, owner) war das ein
-- mandantenuebergreifendes Schreibprimitiv.
--
-- Deshalb: erst allen alles entziehen, dann gezielt genau die Funktionen
-- freigeben, die eine anfrage-gebundene Sitzung wirklich selbst auswertet.
-- Das sind ausschliesslich die in RLS-Policies verwendeten Rechtefunktionen
-- (Policy-Ausdruecke laufen mit den Rechten des Abfragenden) sowie
-- notes.is_internal_maintenance, das die beiden Identitaets-Trigger
-- aufrufen -- die laufen bewusst NICHT als definer und damit als Aufrufer.
-- Alles andere (Trigger-Funktionen, interne Helfer) bleibt dem
-- Tabelleneigentuemer vorbehalten; Trigger feuern unabhaengig davon, weil
-- Postgres beim Ausloesen kein EXECUTE-Recht des Auslosenden verlangt.
-- Bewusst auch "authenticated" mit entziehen, nicht nur PUBLIC: nur so ist
-- dieser Block die alleinige Quelle der Wahrheit und ein irgendwann von Hand
-- erteiltes GRANT wird beim naechsten Einspielen wieder eingesammelt.
revoke all on all functions in schema notes from public, authenticated;

grant execute on function notes.folder_permission(uuid)                        to authenticated;
grant execute on function notes.effective_permission(uuid)                     to authenticated;
grant execute on function notes.can_administer_share_target(text, uuid)        to authenticated;
grant execute on function notes.share_target_exists(text, uuid)                to authenticated;
grant execute on function notes.target_id_already_referenced(text, uuid)       to authenticated;
grant execute on function notes.is_internal_maintenance(uuid)                  to authenticated;
grant execute on function notes.can_delete_note_content(uuid)                  to authenticated;
grant execute on function notes.count_foreign_in_subtree(uuid)                  to authenticated;

commit;
