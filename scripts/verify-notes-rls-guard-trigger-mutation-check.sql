-- Mutationstest fuer die Identitaets-Schutz-Trigger
-- (notes.guard_folder_identity_columns / notes.guard_note_identity_columns).
--
-- Beweist, dass die Faelle [B9]/[B10]/[B11]/[B13]/[B14]/[B16]/[B18]/[D1]-[D4] in
-- scripts/verify-notes-rls.sql tatsaechlich etwas Reales pruefen und nicht
-- "by construction" immer bestehen (genau das war der Befund aus Runde 2 des
-- Sicherheits-Reviews: ein `raise exception` ohne eigenes errcode wurde vom
-- eigenen `exception when raise_exception`-Handler geschluckt, und die
-- Subtransaktions-Rollback-Semantik liess die anschliessende assert-Pruefung
-- ebenfalls fehlerhaft "bestehen").
--
-- Siebzehn Mutationsstufen, jede fuer sich beweiskraeftig. Der Buchstabe G ist
-- absichtlich frei: die zugehoerige Verschiebe-Regel aus Runde 6 ist mit dem
-- Produktentscheid vom 2026-08-04 entfallen, die Stufe waere sinnlos geworden (Review Runde 3: "der
-- Reviewer merkte an, dass das bisherige Skript zeigt, DASS der Trigger
-- trage-faehig ist, aber nicht WELCHER Zweig"):
--   A) nur der folder_id-Zweig aus guard_note_identity_columns() entfernt
--      (Trigger bleibt angehaengt, inherit_shares bleibt geschuetzt)
--   B) nur der inherit_shares-Zweig entfernt (folder_id bleibt geschuetzt)
--   C) nur der ancestor_ids-Zweig aus guard_folder_identity_columns() entfernt
--      (Runde 4; Trigger inkl. WHEN-Klausel bleibt unveraendert angehaengt,
--      owner_id/scope/parent_id bleiben geschuetzt)
--   D) beide Trigger komplett entfernt (Grobtest wie in Runde 2)
--   E) nur der id-Zweig aus beiden Guards entfernt (Runde 5; andere
--      Beweisform, siehe Kommentar bei der Stufe -- der PK-Tausch scheitert
--      dort auch ohne den Zweig, nur eben nicht mehr am Trigger)
--   F) Bereichs-Kaskade entfernt (Runde 6, Befund L1)
--   H) Rettungstrigger vor dem Ordnerloeschen entfernt (Runde 6, Produktentscheid)
--   I) Eigentuemer-Zweig der SELECT-Policy entfernt (Runde 6, Befund L3)
--   J) Nachzug-Ausnahme wieder auf NEW.parent_id gestellt (Runde 7, F1)
--   K) die beiden deleted_at-Zweige entfernt (Runde 7, S4)
--   L) current_user-Bedingung aus dem Wartungsmodus entfernt (Runde 7, F4)
--   M) EXECUTE auf notes.ensure_rescue_folder zurueckgegeben (Runde 7, F2)
--   N) Ziel-Bereichsregel der Notizseite entfernt (Runde 8, N1)
--   O) Invariante "privat nur, wenn alles einem gehoert" entfernt (Runde 8, N2)
--   P) Loesch-Policies fuer Versionen/Anhaenge zurueck auf Schreibrecht (Runde 8, N3)
--   Q) Identitaets-Trigger fuer Anhaenge entfernt (Runde 9)
--   R) Regel "owner_id darf nicht null werden" entfernt (Runde 9)
-- Jede Stufe ersetzt die Funktion(en) unabhaengig von der vorigen -- es ist
-- keine Wiederherstellung zwischen den Stufen noetig, weil jede `create or
-- replace function` die komplette, in sich stimmige Mutation traegt.
--
-- Erwartete Ausgabe bei intakter Kopplung Trigger <-> Testfall:
--   NOTICE: [MUTATION A] OK: ohne folder_id-Zweig gelingt das Verschieben ...
--   NOTICE: [MUTATION B] OK: ohne inherit_shares-Zweig gelingt das Umschalten ...
--   NOTICE: [MUTATION C] OK: ohne ancestor_ids-Zweig gelingt das direkte Setzen ...
--   NOTICE: [MUTATION D] OK: ohne Trigger gelingt die Eigentuemeruebernahme ...
--   NOTICE: [MUTATION D] OK: ohne Trigger gelingt die Bereichsuebernahme ...
--   NOTICE: [MUTATION D] OK: ohne Trigger gelingt das Verschieben in die Falle ...
--   NOTICE: [MUTATION E1] OK: ohne id-Zweig kommt die Ablehnung nicht mehr vom Trigger ...
--   NOTICE: [MUTATION E2] OK: ohne id-Zweig UND ohne SELECT-Policy gelingt der PK-Tausch ...
--   ROLLBACK
--
--   psql "$(node -e "const c=require('./data/runtime-config.json');process.stdout.write(c.database?.databaseUrl??'')")" -v ON_ERROR_STOP=1 -f scripts/verify-notes-rls-guard-trigger-mutation-check.sql
--
-- Diese Datei aendert nichts dauerhaft (alles innerhalb von begin/rollback)
-- und ist absichtlich KEIN Teil des normalen Verifikationslaufs
-- (scripts/verify-notes-rls.sql) -- sie prueft die Pruefung selbst, nicht
-- das Feature.

begin;

do $$
declare
  v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  if v_tenant is null then
    raise exception 'Kein Mandant vorhanden — zuerst Seed einspielen';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email,
    email_confirmed_at, created_at, updated_at,
    is_sso_user, is_anonymous
  ) values
    ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
     'authenticated', 'authenticated', 'owner@test.local', now(), now(), now(), false, false),
    ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222',
     'authenticated', 'authenticated', 'other@test.local', now(), now(), now(), false, false)
  on conflict (id) do nothing;

  insert into public.profiles (id, tenant_id, email, display_name)
       values ('11111111-1111-1111-1111-111111111111', v_tenant, 'owner@test.local', 'Eigentuemer'),
              ('22222222-2222-2222-2222-222222222222', v_tenant, 'other@test.local', 'Angreifer')
  on conflict (id) do nothing;

  -- Persoenlicher Ordner + Notiz des Eigentuemers, plus eine (legitime)
  -- write-Freigabe an den Angreifer -- dieselbe Ausgangslage wie [B7]/[B8]
  -- im echten Skript, direkt als Eigentuemer angelegt (kein Rollenwechsel
  -- fuer die Fixtur noetig, da hier als privilegierter Aufrufer agiert wird).
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999891', v_tenant, 'personal',
               '11111111-1111-1111-1111-111111111111', 'Mutationstest Ordner');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title)
       values ('99999999-9999-9999-9999-999999999892', v_tenant,
               '99999999-9999-9999-9999-999999999891',
               '11111111-1111-1111-1111-111111111111', 'Mutationstest Notiz');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', '99999999-9999-9999-9999-999999999892',
               'user', '22222222-2222-2222-2222-222222222222', 'write');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', '99999999-9999-9999-9999-999999999891',
               'user', '22222222-2222-2222-2222-222222222222', 'write');

  -- Angreifer-Falle fuer die Verschiebe-Mutationen: eigener Ordner mit
  -- everyone/read-Freigabe.
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999893', v_tenant, 'personal',
               '22222222-2222-2222-2222-222222222222', 'Mutationstest Angreifer-Falle');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', '99999999-9999-9999-9999-999999999893',
               'everyone', null, 'read');

  -- Fixtur fuer die inherit_shares-Mutation (B): Unternehmens-Ordner mit
  -- everyone/read-Freigabe, darin eine Notiz mit abgeschalteter Vererbung,
  -- an den Angreifer nur mit einer Notiz-write-Freigabe freigegeben (kein
  -- notes.manage in dieser Fixtur -- der Angreifer haelt hier ohnehin nie
  -- notes.manage, anders als im Hauptskript, wo es extra entzogen werden
  -- muss).
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999894', v_tenant, 'company',
               '11111111-1111-1111-1111-111111111111', 'Mutationstest Unternehmensordner (everyone/read)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', '99999999-9999-9999-9999-999999999894', 'everyone', null, 'read');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, inherit_shares)
       values ('99999999-9999-9999-9999-999999999897', v_tenant,
               '99999999-9999-9999-9999-999999999894',
               '11111111-1111-1111-1111-111111111111', 'Mutationstest Notiz ohne Vererbung', false);
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', '99999999-9999-9999-9999-999999999897',
               'user', '22222222-2222-2222-2222-222222222222', 'write');
end;
$$;

grant usage on schema notes to authenticated;
grant select, insert, update, delete on all tables in schema notes to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- Angreifer

-- ═══════════════════════════════════════════════════════════════
-- MUTATION A: nur der folder_id-Zweig entfernt (inherit_shares bleibt
-- geschuetzt, der Trigger bleibt angehaengt). Entspricht [B13].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.guard_note_identity_columns()
returns trigger
language plpgsql
as $$
declare
  v_may_change_audience boolean;
begin
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id einer Notiz ist unveraenderlich';
  end if;

  if new.owner_id is distinct from old.owner_id
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf eine Notiz uebertragen';
  end if;

  -- MUTATION A: folder_id absichtlich NICHT mehr geprueft.
  if new.inherit_shares is distinct from old.inherit_shares then
    v_may_change_audience := (
      auth.uid() = old.owner_id
      or (
        public.has_permission('notes.manage')
        and exists (select 1 from notes.folders f where f.id = old.folder_id and f.scope = 'company')
      )
    );
    if not v_may_change_audience then
      raise exception 'notes: Notiz darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben oder in der Freigaben-Vererbung umgeschaltet werden';
    end if;
  end if;

  return new;
end;
$$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare
  v_folder uuid;
begin
  update notes.notes
     set folder_id = '99999999-9999-9999-9999-999999999893'
   where id = '99999999-9999-9999-9999-999999999892';
  select folder_id into v_folder from notes.notes where id = '99999999-9999-9999-9999-999999999892';
  assert v_folder = '99999999-9999-9999-9999-999999999893',
    format('[MUTATION A] FEHLGESCHLAGEN: Verschieben der Notiz haette ohne folder_id-Zweig gelingen sollen, folder_id war %s', v_folder);
  raise notice '[MUTATION A] OK: ohne folder_id-Zweig gelingt das Verschieben der Notiz in die Falle (folder_id = %). Damit ist bewiesen, dass [B13] speziell den folder_id-Zweig prueft.', v_folder;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION B: nur der inherit_shares-Zweig entfernt (folder_id bleibt
-- geschuetzt). Entspricht [B14].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.guard_note_identity_columns()
returns trigger
language plpgsql
as $$
declare
  v_may_change_audience boolean;
begin
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id einer Notiz ist unveraenderlich';
  end if;

  if new.owner_id is distinct from old.owner_id
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf eine Notiz uebertragen';
  end if;

  -- MUTATION B: inherit_shares absichtlich NICHT mehr geprueft.
  if new.folder_id is distinct from old.folder_id then
    v_may_change_audience := (
      auth.uid() = old.owner_id
      or (
        public.has_permission('notes.manage')
        and exists (select 1 from notes.folders f where f.id = old.folder_id and f.scope = 'company')
      )
    );
    if not v_may_change_audience then
      raise exception 'notes: Notiz darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben oder in der Freigaben-Vererbung umgeschaltet werden';
    end if;

    if notes.folder_permission(new.folder_id) <> 'write' then
      raise exception 'notes: Zielordner beim Verschieben einer Notiz erfordert Schreibrecht';
    end if;
  end if;

  return new;
end;
$$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare
  v_inherit boolean;
begin
  update notes.notes set inherit_shares = true
   where id = '99999999-9999-9999-9999-999999999897';
  select inherit_shares into v_inherit from notes.notes where id = '99999999-9999-9999-9999-999999999897';
  assert v_inherit = true,
    format('[MUTATION B] FEHLGESCHLAGEN: Umschalten von inherit_shares haette ohne diesen Zweig gelingen sollen, war %s', v_inherit);
  raise notice '[MUTATION B] OK: ohne inherit_shares-Zweig gelingt das Umschalten (inherit_shares = %). Damit ist bewiesen, dass [B14] speziell den inherit_shares-Zweig prueft.', v_inherit;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION C: nur der ancestor_ids-Zweig aus guard_folder_identity_columns()
-- entfernt (Review Runde 4). Der Trigger bleibt inklusive seiner
-- WHEN-Klausel unveraendert angehaengt, owner_id/scope/tenant_id/parent_id
-- bleiben geschuetzt -- es faellt ausschliesslich die Ablehnung
-- aufrufer-gesetzter ancestor_ids weg. Entspricht [B16].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.guard_folder_identity_columns()
returns trigger
language plpgsql
as $$
begin
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id eines Ordners ist unveraenderlich';
  end if;

  -- MUTATION C: ancestor_ids absichtlich NICHT mehr geprueft.

  if new.id is distinct from old.id then
    raise exception 'notes: id eines Ordners ist unveraenderlich';
  end if;

  if (new.owner_id is distinct from old.owner_id or new.scope is distinct from old.scope)
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf Eigentuemer oder Bereich eines Ordners aendern';
  end if;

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
  end if;

  return new;
end;
$$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare
  v_ancestors uuid[];
begin
  -- Der Angreifer haelt nur eine write-Freigabe auf ...891 und faesst
  -- parent_id bewusst NICHT an -- genau der Weg, der [B11] umging.
  update notes.folders
     set ancestor_ids = array['99999999-9999-9999-9999-999999999893'::uuid]
   where id = '99999999-9999-9999-9999-999999999891';
  select ancestor_ids into v_ancestors from notes.folders
   where id = '99999999-9999-9999-9999-999999999891';
  assert v_ancestors = array['99999999-9999-9999-9999-999999999893'::uuid],
    format('[MUTATION C] FEHLGESCHLAGEN: das direkte Setzen von ancestor_ids haette ohne diesen Zweig gelingen sollen, war %s', v_ancestors);
  raise notice '[MUTATION C] OK: ohne ancestor_ids-Zweig gelingt das direkte Setzen der Vorfahrenkette (ancestor_ids = %). Damit ist bewiesen, dass [B16] speziell den ancestor_ids-Zweig prueft.', v_ancestors;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION D: beide Trigger komplett entfernt (Grobtest, wie in Runde 2).
-- Entspricht [B9]/[B10]/[B11].
-- ═══════════════════════════════════════════════════════════════
reset role;
drop trigger guard_notes_folders_identity on notes.folders;
drop trigger guard_notes_notes_identity on notes.notes;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- Angreifer

do $$
declare
  v_owner_id uuid;
  v_scope    text;
  v_parent   uuid;
begin
  -- Entspricht [B9]: ohne Trigger MUSS die Eigentuemeruebernahme gelingen.
  update notes.notes
     set owner_id = '22222222-2222-2222-2222-222222222222'
   where id = '99999999-9999-9999-9999-999999999892';
  select owner_id into v_owner_id from notes.notes where id = '99999999-9999-9999-9999-999999999892';
  assert v_owner_id = '22222222-2222-2222-2222-222222222222',
    format('[MUTATION D] FEHLGESCHLAGEN: Eigentuemeruebernahme haette ohne Trigger gelingen sollen, owner_id war %s', v_owner_id);
  raise notice '[MUTATION D] OK: ohne Trigger gelingt die Eigentuemeruebernahme (owner_id = %). Damit ist bewiesen, dass [B9] im echten Skript etwas Reales prueft.', v_owner_id;

  -- Entspricht [B10]: ohne Trigger MUSS die Bereichsuebernahme gelingen.
  update notes.folders
     set scope = 'company'
   where id = '99999999-9999-9999-9999-999999999891';
  select scope into v_scope from notes.folders where id = '99999999-9999-9999-9999-999999999891';
  assert v_scope = 'company',
    format('[MUTATION D] FEHLGESCHLAGEN: Bereichsuebernahme haette ohne Trigger gelingen sollen, scope war %s', v_scope);
  raise notice '[MUTATION D] OK: ohne Trigger gelingt die Bereichsuebernahme (scope = %). Damit ist bewiesen, dass [B10] im echten Skript etwas Reales prueft.', v_scope;

  -- Entspricht [B11]: ohne Trigger MUSS das Verschieben in die Falle gelingen.
  -- Bereich vorher zurueck auf 'personal' setzen (durch den vorigen Schritt
  -- oben auf 'company' gesetzt) -- die Falle ist scope='personal', und
  -- Task 1s sync_folder_ancestors-Trigger (der bleibt aktiv, nur UNSERE
  -- beiden Trigger wurden entfernt) besteht unabhaengig davon weiterhin auf
  -- gleichem Bereich zwischen Ordner und Elternordner. Das ist hier nur
  -- Fixtur-Housekeeping, kein Teil der zu beweisenden Mutation.
  update notes.folders
     set scope = 'personal'
   where id = '99999999-9999-9999-9999-999999999891'
     and parent_id is null;

  update notes.folders
     set parent_id = '99999999-9999-9999-9999-999999999893'
   where id = '99999999-9999-9999-9999-999999999891';
  select parent_id into v_parent from notes.folders where id = '99999999-9999-9999-9999-999999999891';
  assert v_parent = '99999999-9999-9999-9999-999999999893',
    format('[MUTATION D] FEHLGESCHLAGEN: Verschieben in die Falle haette ohne Trigger gelingen sollen, parent_id war %s', v_parent);
  raise notice '[MUTATION D] OK: ohne Trigger gelingt das Verschieben in die Falle (parent_id = %). Damit ist bewiesen, dass [B11] im echten Skript etwas Reales prueft.', v_parent;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION E: nur der id-Zweig aus BEIDEN Guards entfernt (Review Runde 5).
-- Entspricht [B18].
--
-- Diese Stufe hat bewusst eine ANDERE Beweisform als A–D, und zwar aus einem
-- inhaltlichen Grund: der Angriff gelingt hier auch ohne den Zweig NICHT.
-- Postgres wendet bei UPDATE zusaetzlich die SELECT-Policy als WITH CHECK auf
-- die neue Zeile an, und folder_permission/effective_permission der NEUEN id
-- liefern 'none' (die Zeile ist unter der neuen id im Snapshot nicht
-- sichtbar) -- der PK-Tausch scheitert also mit SQLSTATE 42501 statt mit dem
-- P0001 des Triggers. Genau deshalb prueft [B18] nicht "wurde abgelehnt",
-- sondern WER abgelehnt hat. Diese Stufe beweist beide Haelften:
--   E1: ohne den Zweig kommt die Ablehnung nicht mehr vom Trigger, sondern
--       von RLS (42501) -- [B18] schlaegt darauf an.
--   E2: nimmt man zusaetzlich die SELECT-Policy weg, gelingt der PK-Tausch
--       tatsaechlich -- der id-Zweig ist also der einzige ausgesprochene
--       Schutz, der RLS-Treffer nur ein Nebeneffekt.
-- MUTATION D hat die beiden Trigger entfernt; diese Stufe haengt sie in
-- mutierter Form wieder an.
-- ═══════════════════════════════════════════════════════════════
reset role;

create or replace function notes.guard_folder_identity_columns()
returns trigger
language plpgsql
as $$
begin
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id eines Ordners ist unveraenderlich';
  end if;

  if new.ancestor_ids is distinct from old.ancestor_ids then
    raise exception 'notes: ancestor_ids wird ausschliesslich von notes.sync_folder_ancestors gepflegt und darf nicht vom Aufrufer gesetzt werden';
  end if;

  -- MUTATION E: id absichtlich NICHT mehr geprueft.

  if (new.owner_id is distinct from old.owner_id or new.scope is distinct from old.scope)
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf Eigentuemer oder Bereich eines Ordners aendern';
  end if;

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
  end if;

  return new;
end;
$$;

create or replace function notes.guard_note_identity_columns()
returns trigger
language plpgsql
as $$
declare
  v_may_change_audience boolean;
begin
  if current_setting('notes.allow_identity_change', true) = 'on' and auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'notes: tenant_id einer Notiz ist unveraenderlich';
  end if;

  -- MUTATION E: id absichtlich NICHT mehr geprueft.

  if new.owner_id is distinct from old.owner_id
     and auth.uid() is distinct from old.owner_id then
    raise exception 'notes: nur der aktuelle Eigentuemer darf eine Notiz uebertragen';
  end if;

  if new.folder_id is distinct from old.folder_id
     or new.inherit_shares is distinct from old.inherit_shares then
    v_may_change_audience := (
      auth.uid() = old.owner_id
      or (
        public.has_permission('notes.manage')
        and exists (select 1 from notes.folders f where f.id = old.folder_id and f.scope = 'company')
      )
    );
    if not v_may_change_audience then
      raise exception 'notes: Notiz darf nur vom Eigentuemer oder per notes.manage (Unternehmensbereich) verschoben oder in der Freigaben-Vererbung umgeschaltet werden';
    end if;

    if new.folder_id is distinct from old.folder_id
       and notes.folder_permission(new.folder_id) <> 'write' then
      raise exception 'notes: Zielordner beim Verschieben einer Notiz erfordert Schreibrecht';
    end if;
  end if;

  return new;
end;
$$;

-- Trigger in mutierter Form wieder anhaengen (MUTATION D hatte sie entfernt),
-- ohne id in der WHEN-Klausel -- passend zur entfernten Pruefung.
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
)
execute function notes.guard_folder_identity_columns();

drop trigger if exists guard_notes_notes_identity on notes.notes;
create trigger guard_notes_notes_identity
before update on notes.notes
for each row
when (
  old.owner_id is distinct from new.owner_id
  or old.tenant_id is distinct from new.tenant_id
  or old.folder_id is distinct from new.folder_id
  or old.inherit_shares is distinct from new.inherit_shares
)
execute function notes.guard_note_identity_columns();

-- Frische Fixtur fuer diese Stufe (die vorherigen Stufen haben die alte
-- veraendert): Ordner und Notiz gehoeren dem Angreifer selbst -- die
-- Unveraenderlichkeit der id gilt auch fuer den Eigentuemer.
do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  -- ...895 bleibt bewusst LEER: ein Ordner mit Notizen kann seinen
  -- Primaerschluessel schon wegen des Fremdschluessels notes.notes.folder_id
  -- nicht wechseln, das wuerde die Aussage der Stufe verwaessern.
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999895', v_tenant, 'personal',
               '22222222-2222-2222-2222-222222222222', 'Mutation E Ordner (leer)'),
              ('99999999-9999-9999-9999-999999999898', v_tenant, 'personal',
               '22222222-2222-2222-2222-222222222222', 'Mutation E Ordner mit Notiz');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title)
       values ('99999999-9999-9999-9999-999999999896', v_tenant,
               '99999999-9999-9999-9999-999999999898',
               '22222222-2222-2222-2222-222222222222', 'Mutation E Notiz');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
begin
  begin
    update notes.folders set id = '99999999-9999-9999-9999-999999999885'
     where id = '99999999-9999-9999-9999-999999999895';
    raise notice '[MUTATION E1] OK: ohne id-Zweig gelingt der PK-Tausch am Ordner sogar direkt.';
  exception
    when insufficient_privilege then
      raise notice '[MUTATION E1] OK: ohne id-Zweig kommt die Ablehnung nicht mehr vom Trigger, sondern von RLS (%). Genau darauf schlaegt [B18] an.', sqlerrm;
    when raise_exception then
      raise exception '[MUTATION E1] FEHLGESCHLAGEN: der Trigger lehnt weiterhin ab (%) -- der id-Zweig wurde nicht wirklich entfernt', sqlerrm;
  end;
end;
$$;

-- E2: zusaetzlich die SELECT-Policies oeffnen -- dann faellt auch der
-- RLS-Nebeneffekt weg und der PK-Tausch gelingt tatsaechlich.
reset role;
drop policy if exists notes_folders_select on notes.folders;
create policy notes_folders_select on notes.folders for select to authenticated using (true);
drop policy if exists notes_notes_select on notes.notes;
create policy notes_notes_select on notes.notes for select to authenticated using (true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_cnt int;
begin
  update notes.folders set id = '99999999-9999-9999-9999-999999999885'
   where id = '99999999-9999-9999-9999-999999999895';
  select count(*) into v_cnt from notes.folders where id = '99999999-9999-9999-9999-999999999885';
  assert v_cnt = 1, '[MUTATION E2] FEHLGESCHLAGEN: PK-Tausch am Ordner haette gelingen sollen';

  update notes.notes set id = '99999999-9999-9999-9999-999999999886'
   where id = '99999999-9999-9999-9999-999999999896';
  select count(*) into v_cnt from notes.notes where id = '99999999-9999-9999-9999-999999999886';
  assert v_cnt = 1, '[MUTATION E2] FEHLGESCHLAGEN: PK-Tausch an der Notiz haette gelingen sollen';

  raise notice '[MUTATION E2] OK: ohne id-Zweig UND ohne SELECT-Policy gelingt der PK-Tausch an Ordner und Notiz. Damit ist bewiesen, dass der id-Zweig der einzige ausgesprochene Schutz ist und der RLS-Treffer nur ein Nebeneffekt.';
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION F: Bereichs-Kaskade entfernt (Review Runde 6, Befund L1).
-- Entspricht [D1].
-- ═══════════════════════════════════════════════════════════════
reset role;
drop trigger if exists cascade_scope_notes_folders on notes.folders;

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('7a000000-0000-0000-0000-000000000001', v_tenant, 'company',
               '11111111-1111-1111-1111-111111111111', 'Mutation F Wurzel');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name)
       values ('7a000000-0000-0000-0000-000000000002', v_tenant,
               '7a000000-0000-0000-0000-000000000001', 'company',
               '11111111-1111-1111-1111-111111111111', 'Mutation F Unterordner');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';

do $$
declare v_scope text;
begin
  update notes.folders set scope = 'personal' where id = '7a000000-0000-0000-0000-000000000001';
  select scope into v_scope from notes.folders where id = '7a000000-0000-0000-0000-000000000002';
  assert v_scope = 'company',
    format('[MUTATION F] FEHLGESCHLAGEN: der Unterordner haette ohne Kaskade auf company stehen bleiben sollen, war %s', v_scope);
  raise notice '[MUTATION F] OK: ohne die Bereichs-Kaskade bleibt der Unterordner auf % stehen, waehrend die Wurzel persoenlich ist. Damit ist bewiesen, dass [D1] speziell die Kaskade prueft.', v_scope;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION H: Rettungstrigger entfernt (Review Runde 6, Produktentscheid).
-- Entspricht [D4].
-- ═══════════════════════════════════════════════════════════════
reset role;
drop trigger if exists rescue_foreign_content_notes_folders on notes.folders;

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('7a000000-0000-0000-0000-000000000005', v_tenant, 'personal',
               '11111111-1111-1111-1111-111111111111', 'Mutation H Ordner von A');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title)
       values ('7a000000-0000-0000-0000-000000000014', v_tenant,
               '7a000000-0000-0000-0000-000000000005',
               '22222222-2222-2222-2222-222222222222', 'Mutation H Notiz von V');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';

do $$
declare v_cnt int;
begin
  delete from notes.folders where id = '7a000000-0000-0000-0000-000000000005';
  reset role;
  select count(*) into v_cnt from notes.notes where id = '7a000000-0000-0000-0000-000000000014';
  assert v_cnt = 0,
    format('[MUTATION H] FEHLGESCHLAGEN: die fremde Notiz haette ohne Rettungstrigger vernichtet werden sollen, gefunden: %s', v_cnt);
  raise notice '[MUTATION H] OK: ohne den Rettungstrigger vernichtet das Loeschen des Ordners die Notiz einer anderen Person (% verbliebene Zeilen). Damit ist bewiesen, dass [D4] speziell diesen Trigger prueft.', v_cnt;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION I: der Eigentuemer-Zweig der SELECT-Policy entfernt (Review
-- Runde 6, Befund L3). Entspricht [D3].
-- ═══════════════════════════════════════════════════════════════
reset role;
drop policy if exists notes_folders_select on notes.folders;
create policy notes_folders_select on notes.folders
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.folder_permission(id) <> 'none');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';

do $$
declare v_id uuid;
begin
  begin
    insert into notes.folders (tenant_id, scope, owner_id, name)
         values (public.current_tenant_id(), 'personal',
                 '11111111-1111-1111-1111-111111111111', 'Mutation I Ordner')
      returning id into v_id;
    raise exception '[MUTATION I] FEHLGESCHLAGEN: "insert ... returning" haette ohne den Eigentuemer-Zweig scheitern sollen (id %)', v_id;
  exception
    when insufficient_privilege then
      raise notice '[MUTATION I] OK: ohne den Eigentuemer-Zweig scheitert "insert ... returning" an RLS (%). Damit ist bewiesen, dass [D3] speziell diesen Zweig prueft.', sqlerrm;
  end;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION J: Nachzug-Ausnahme wieder auf NEW.parent_id gestellt und der
-- Riegel "Bereichswechsel und Verschieben nicht im selben Schritt" entfernt
-- (Review Runde 7, Befund F1). Entspricht [D6].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.guard_folder_identity_columns()
returns trigger
language plpgsql
as $$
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
        where p.id = new.parent_id
          and p.tenant_id = new.tenant_id
          and p.scope = new.scope
     ) then
    raise exception 'notes: nur der aktuelle Eigentuemer darf Eigentuemer oder Bereich eines Ordners aendern';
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
    -- ein Wechsel des Bereichs im selben Befehl. "Company-Inhalt in einen
    -- persoenlichen Baum haengen" ist kein Verschieben, sondern ein
    -- Bereichswechsel PLUS ein Verschieben -- fuer notes.manage waere das der
    -- Weg, fremde Unternehmensinhalte in den eigenen persoenlichen Bereich zu
    -- holen. Der Bereich muss vor dem Verschieben unveraendert sein; ein
    -- gewollter Bereichswechsel laeuft ueber die Kaskade und wird dort
    -- eigenstaendig autorisiert.
    -- MUTATION J: beide Riegel gegen F1 absichtlich entfernt.
  end if;

  return new;
end;
$$;
drop trigger if exists guard_notes_folders_identity on notes.folders;
create trigger guard_notes_folders_identity before update on notes.folders for each row
when (old.owner_id is distinct from new.owner_id or old.scope is distinct from new.scope
   or old.tenant_id is distinct from new.tenant_id or old.parent_id is distinct from new.parent_id
   or old.ancestor_ids is distinct from new.ancestor_ids or old.id is distinct from new.id
   or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_folder_identity_columns();
drop trigger if exists guard_notes_notes_identity on notes.notes;
create trigger guard_notes_notes_identity before update on notes.notes for each row
when (old.owner_id is distinct from new.owner_id or old.tenant_id is distinct from new.tenant_id
   or old.folder_id is distinct from new.folder_id or old.inherit_shares is distinct from new.inherit_shares
   or old.id is distinct from new.id or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_note_identity_columns();

do $$
declare v_tenant uuid; v_perm uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  select id into v_perm from public.permissions where key = 'notes.manage';
  if v_perm is null then
    insert into public.permissions (key, description) values ('notes.manage', 'Test-Fixture')
    returning id into v_perm;
  end if;
  insert into public.user_permission_overrides (tenant_id, user_id, permission_id, is_granted)
       values (v_tenant, '22222222-2222-2222-2222-222222222222', v_perm, true)
  on conflict (tenant_id, user_id, permission_id) do update set is_granted = true;

  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('7b000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Mutation J Unternehmensordner von A'),
    ('7b000000-0000-0000-0000-000000000002', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Mutation J persoenliche Wurzel des Angreifers');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
begin
  update notes.folders
     set parent_id = '7b000000-0000-0000-0000-000000000002',
         scope     = 'personal'
   where id = '7b000000-0000-0000-0000-000000000001';
end;
$$;

-- Privilegiert nachmessen: der Ordner ist nach der Uebernahme persoenlich und
-- gehoert weiterhin A -- fuer den Angreifer selbst also gerade NICHT mehr
-- sichtbar. Genau das macht den Befund so unangenehm.
reset role;
do $$
declare v_scope text; v_parent uuid;
begin
  select scope, parent_id into v_scope, v_parent
    from notes.folders where id = '7b000000-0000-0000-0000-000000000001';
  assert v_scope = 'personal' and v_parent = '7b000000-0000-0000-0000-000000000002',
    format('[MUTATION J] FEHLGESCHLAGEN: die Uebernahme haette ohne die Riegel gelingen sollen (scope %s, parent %s)', v_scope, v_parent);
  raise notice '[MUTATION J] OK: mit steuerbarer Nachzug-Ausnahme holt notes.manage einen fremden Unternehmensordner in den eigenen persoenlichen Baum (scope %, parent %). Damit ist bewiesen, dass [D6] speziell diese Riegel prueft.', v_scope, v_parent;
end;
$$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

-- ═══════════════════════════════════════════════════════════════
-- MUTATION K: die beiden deleted_at-Zweige entfernt (Runde 7, Befund S4).
-- Entspricht [D9].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.guard_folder_identity_columns()
returns trigger
language plpgsql
as $$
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

  -- MUTATION K: deleted_at-Zweig absichtlich entfernt.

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
    -- ein Wechsel des Bereichs im selben Befehl. "Company-Inhalt in einen
    -- persoenlichen Baum haengen" ist kein Verschieben, sondern ein
    -- Bereichswechsel PLUS ein Verschieben -- fuer notes.manage waere das der
    -- Weg, fremde Unternehmensinhalte in den eigenen persoenlichen Bereich zu
    -- holen. Der Bereich muss vor dem Verschieben unveraendert sein; ein
    -- gewollter Bereichswechsel laeuft ueber die Kaskade und wird dort
    -- eigenstaendig autorisiert.
    if new.scope is distinct from old.scope then
      raise exception 'notes: Bereichswechsel und Verschieben duerfen nicht im selben Schritt geschehen -- zuerst den Bereich aendern, dann verschieben';
    end if;
  end if;

  return new;
end;
$$;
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

  -- MUTATION K: deleted_at-Zweig absichtlich entfernt.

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
  end if;

  return new;
end;
$$;
drop trigger if exists guard_notes_folders_identity on notes.folders;
create trigger guard_notes_folders_identity before update on notes.folders for each row
when (old.owner_id is distinct from new.owner_id or old.scope is distinct from new.scope
   or old.tenant_id is distinct from new.tenant_id or old.parent_id is distinct from new.parent_id
   or old.ancestor_ids is distinct from new.ancestor_ids or old.id is distinct from new.id
   or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_folder_identity_columns();
drop trigger if exists guard_notes_notes_identity on notes.notes;
create trigger guard_notes_notes_identity before update on notes.notes for each row
when (old.owner_id is distinct from new.owner_id or old.tenant_id is distinct from new.tenant_id
   or old.folder_id is distinct from new.folder_id or old.inherit_shares is distinct from new.inherit_shares
   or old.id is distinct from new.id or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_note_identity_columns();

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_del timestamptz;
begin
  update notes.folders set deleted_at = now()
   where id = '99999999-9999-9999-9999-999999999891';
  select deleted_at into v_del from notes.folders where id = '99999999-9999-9999-9999-999999999891';
  assert v_del is not null,
    '[MUTATION K] FEHLGESCHLAGEN: deleted_at haette ohne den Zweig gesetzt werden koennen sollen';
  raise notice '[MUTATION K] OK: ohne den deleted_at-Zweig legt eine blosse write-Freigabe den fremden Ordner in den Papierkorb (deleted_at = %). Damit ist bewiesen, dass [D9] speziell diesen Zweig prueft.', v_del;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION L: current_user-Bedingung aus dem Wartungsmodus entfernt
-- (Runde 7, Befund F4). Entspricht [D8].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.is_internal_maintenance(p_row_id uuid)
returns boolean language sql stable as $$
  -- MUTATION L: nur noch die GUC, ohne current_user-Bedingung.
  select p_row_id::text = any(
           string_to_array(coalesce(current_setting('notes.maintenance_rows', true), ''), ','));
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_owner uuid;
begin
  perform set_config('notes.maintenance_rows', '99999999-9999-9999-9999-999999999891', true);
  update notes.folders set owner_id = '22222222-2222-2222-2222-222222222222'
   where id = '99999999-9999-9999-9999-999999999891';
  select owner_id into v_owner from notes.folders where id = '99999999-9999-9999-9999-999999999891';
  assert v_owner = '22222222-2222-2222-2222-222222222222',
    '[MUTATION L] FEHLGESCHLAGEN: die Uebernahme haette ohne die current_user-Bedingung gelingen sollen';
  raise notice '[MUTATION L] OK: ohne die current_user-Bedingung genuegt die selbst gesetzte GUC, um die Identitaets-Trigger stillzulegen (owner_id = %). Damit ist bewiesen, dass [D8] speziell diese Bedingung prueft.', v_owner;
  perform set_config('notes.maintenance_rows', '', true);
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION M: EXECUTE auf notes.ensure_rescue_folder zurueckgegeben und die
-- interne current_user-Pruefung entfernt (Runde 7, Befund F2). Entspricht [D7].
-- ═══════════════════════════════════════════════════════════════
reset role;
create or replace function notes.ensure_rescue_folder(p_tenant_id uuid, p_owner_id uuid)
returns uuid language plpgsql security definer set search_path = notes, public, pg_temp as $$
declare v_id uuid;
begin
  -- MUTATION M: beide Riegel absichtlich entfernt.
  insert into notes.folders (tenant_id, parent_id, scope, owner_id, name)
       values (p_tenant_id, null, 'personal', p_owner_id, 'Aus geloeschten Ordnern')
    returning id into v_id;
  return v_id;
end;
$$;
grant execute on function notes.ensure_rescue_folder(uuid, uuid) to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_id uuid;
begin
  v_id := notes.ensure_rescue_folder(public.current_tenant_id(),
                                     '11111111-1111-1111-1111-111111111111');
  assert v_id is not null,
    '[MUTATION M] FEHLGESCHLAGEN: der Aufruf haette ohne die Riegel gelingen sollen';
  raise notice '[MUTATION M] OK: mit EXECUTE fuer PUBLIC/authenticated legt ein gewoehnlicher Benutzer ueber die definer-Funktion eine Zeile fuer eine FREMDE Person an (id %). Damit ist bewiesen, dass [D7] speziell den EXECUTE-Entzug prueft.', v_id;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION N: Ziel-Bereichsregel der Notizseite entfernt (Runde 8, N1).
-- Entspricht [D11].
-- ═══════════════════════════════════════════════════════════════
reset role;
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

    -- MUTATION N: Ziel-Bereichsregel der Notizseite absichtlich entfernt.
  end if;

  return new;
end;
$$;
drop trigger if exists guard_notes_notes_identity on notes.notes;
create trigger guard_notes_notes_identity before update on notes.notes for each row
when (old.owner_id is distinct from new.owner_id or old.tenant_id is distinct from new.tenant_id
   or old.folder_id is distinct from new.folder_id or old.inherit_shares is distinct from new.inherit_shares
   or old.id is distinct from new.id or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_note_identity_columns();

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('7c000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Mutation N Unternehmensordner von A'),
    ('7c000000-0000-0000-0000-000000000002', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Mutation N persoenlicher Ordner des manage-Inhabers');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('7c000000-0000-0000-0000-000000000011', v_tenant, '7c000000-0000-0000-0000-000000000001',
     '11111111-1111-1111-1111-111111111111', 'Mutation N Unternehmensnotiz von A');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_folder uuid;
begin
  update notes.notes set folder_id = '7c000000-0000-0000-0000-000000000002'
   where id = '7c000000-0000-0000-0000-000000000011';
  select folder_id into v_folder from notes.notes where id = '7c000000-0000-0000-0000-000000000011';
  assert v_folder = '7c000000-0000-0000-0000-000000000002',
    format('[MUTATION N] FEHLGESCHLAGEN: das Verschieben haette ohne die Regel gelingen sollen, folder_id war %s', v_folder);
  raise notice '[MUTATION N] OK: ohne die Ziel-Bereichsregel zieht notes.manage eine fremde Unternehmensnotiz in den eigenen persoenlichen Ordner (folder_id = %). Damit ist bewiesen, dass [D11] speziell diese Regel prueft.', v_folder;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION O: die Invariante "privat machen kann nur, wem alles darin
-- gehoert" entfernt (Runde 8, N2). Entspricht [D12].
--
-- MUTATION F hat den Kaskaden-Trigger entfernt; diese Stufe braucht ihn und
-- haengt ihn deshalb zuerst wieder an -- geprueft wird hier ausschliesslich
-- die fehlende Invariante, nicht die fehlende Kaskade.
-- ═══════════════════════════════════════════════════════════════
reset role;
drop trigger if exists cascade_scope_notes_folders on notes.folders;
create trigger cascade_scope_notes_folders
after update of scope on notes.folders
for each row execute function notes.cascade_folder_scope();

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

  -- MUTATION O: die Invariante absichtlich entfernt.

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
drop trigger if exists guard_notes_folders_identity on notes.folders;
create trigger guard_notes_folders_identity before update on notes.folders for each row
when (old.owner_id is distinct from new.owner_id or old.scope is distinct from new.scope
   or old.tenant_id is distinct from new.tenant_id or old.parent_id is distinct from new.parent_id
   or old.ancestor_ids is distinct from new.ancestor_ids or old.id is distinct from new.id
   or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_folder_identity_columns();

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('7d000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '22222222-2222-2222-2222-222222222222', 'Mutation O Wurzel des manage-Inhabers');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name) values
    ('7d000000-0000-0000-0000-000000000002', v_tenant, '7d000000-0000-0000-0000-000000000001',
     'company', '11111111-1111-1111-1111-111111111111', 'Mutation O fremder Unterbaum von A');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('7d000000-0000-0000-0000-000000000011', v_tenant, '7d000000-0000-0000-0000-000000000002',
     '11111111-1111-1111-1111-111111111111', 'Mutation O Notiz von A');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
begin
  update notes.folders set scope = 'personal'
   where id = '7d000000-0000-0000-0000-000000000001';
end;
$$;

reset role;
do $$
declare v_root text; v_child text;
begin
  select scope into v_root  from notes.folders where id = '7d000000-0000-0000-0000-000000000001';
  select scope into v_child from notes.folders where id = '7d000000-0000-0000-0000-000000000002';
  assert v_root = 'personal' and v_child = 'personal',
    format('[MUTATION O] FEHLGESCHLAGEN: das Privatstellen haette ohne die Invariante gelingen sollen (Wurzel %s, fremdes Kind %s)', v_root, v_child);
  raise notice '[MUTATION O] OK: ohne die Invariante zieht das Privatstellen den fremden Unterbaum mit in den persoenlichen Bereich des manage-Inhabers (Wurzel %, fremdes Kind %). Damit ist bewiesen, dass [D12] speziell die Invariante prueft.', v_root, v_child;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION P: Loesch-Policies fuer Versionen/Anhaenge zurueck auf blosses
-- Schreibrecht (Runde 8, N3). Entspricht [D13].
-- ═══════════════════════════════════════════════════════════════
drop policy if exists notes_note_versions_delete on notes.note_versions;
create policy notes_note_versions_delete on notes.note_versions
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and notes.effective_permission(note_id) = 'write');
drop policy if exists notes_note_attachments_delete on notes.note_attachments;
create policy notes_note_attachments_delete on notes.note_attachments
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and notes.effective_permission(note_id) = 'write');

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('7e000000-0000-0000-0000-000000000001', v_tenant, 'personal',
     '11111111-1111-1111-1111-111111111111', 'Mutation P Ordner von A');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('7e000000-0000-0000-0000-000000000011', v_tenant, '7e000000-0000-0000-0000-000000000001',
     '11111111-1111-1111-1111-111111111111', 'Mutation P Notiz von A');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', '7e000000-0000-0000-0000-000000000011', 'user',
               '22222222-2222-2222-2222-222222222222', 'write');
  insert into notes.note_versions (tenant_id, note_id, content_text)
       values (v_tenant, '7e000000-0000-0000-0000-000000000011', 'Fassung 0');
  insert into notes.note_attachments (tenant_id, note_id, file_name, mime_type, size_bytes, storage_path)
       values (v_tenant, '7e000000-0000-0000-0000-000000000011', 'a.pdf', 'application/pdf', 5, 'notes/a.pdf');
  -- notes.manage wuerde den Fall verwaessern: der Bearbeiter soll hier nichts
  -- als seine write-Freigabe haben.
  delete from public.user_permission_overrides
   where tenant_id = v_tenant and user_id = '22222222-2222-2222-2222-222222222222';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_v int; v_a int;
begin
  delete from notes.note_versions where note_id = '7e000000-0000-0000-0000-000000000011';
  get diagnostics v_v = row_count;
  delete from notes.note_attachments where note_id = '7e000000-0000-0000-0000-000000000011';
  get diagnostics v_a = row_count;
  assert v_v = 1 and v_a = 1,
    format('[MUTATION P] FEHLGESCHLAGEN: das Loeschen haette mit blossem Schreibrecht gelingen sollen (Versionen %s, Anhaenge %s)', v_v, v_a);
  raise notice '[MUTATION P] OK: mit der alten Regel vernichtet ein blosser Bearbeiter Versionsgeschichte (%) und Anhaenge (%) einer fremden Notiz. Damit ist bewiesen, dass [D13] speziell die neue Loesch-Autoritaet prueft.', v_v, v_a;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION Q: Identitaets-Trigger fuer Anhaenge entfernt (Runde 9).
-- Entspricht [D14].
-- ═══════════════════════════════════════════════════════════════
reset role;
drop trigger if exists guard_notes_note_attachments_identity on notes.note_attachments;

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('7f000000-0000-0000-0000-000000000001', v_tenant, 'personal',
     '11111111-1111-1111-1111-111111111111', 'Mutation Q Ordner von A'),
    ('7f000000-0000-0000-0000-000000000002', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Mutation Q Ordner des Bearbeiters');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('7f000000-0000-0000-0000-000000000011', v_tenant, '7f000000-0000-0000-0000-000000000001',
     '11111111-1111-1111-1111-111111111111', 'Mutation Q Notiz von A'),
    ('7f000000-0000-0000-0000-000000000012', v_tenant, '7f000000-0000-0000-0000-000000000002',
     '22222222-2222-2222-2222-222222222222', 'Mutation Q eigene Notiz des Bearbeiters');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', '7f000000-0000-0000-0000-000000000011', 'user',
               '22222222-2222-2222-2222-222222222222', 'write');
  insert into notes.note_attachments (tenant_id, note_id, file_name, mime_type, size_bytes, storage_path)
       values (v_tenant, '7f000000-0000-0000-0000-000000000011', 'q.pdf', 'application/pdf', 7, 'notes/q.pdf');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
declare v_moved int; v_deleted int;
begin
  update notes.note_attachments set note_id = '7f000000-0000-0000-0000-000000000012'
   where note_id = '7f000000-0000-0000-0000-000000000011';
  get diagnostics v_moved = row_count;
  delete from notes.note_attachments where note_id = '7f000000-0000-0000-0000-000000000012';
  get diagnostics v_deleted = row_count;
  assert v_moved = 1 and v_deleted = 1,
    format('[MUTATION Q] FEHLGESCHLAGEN: Umhaengen und Loeschen haetten ohne den Trigger gelingen sollen (umgehaengt %s, geloescht %s)', v_moved, v_deleted);
  raise notice '[MUTATION Q] OK: ohne den Identitaets-Trigger haengt ein blosser Bearbeiter den fremden Anhang auf die eigene Notiz um (%) und loescht ihn dort (%) -- die Loesch-Autoritaet aus [D13] ist damit umgangen. Damit ist bewiesen, dass [D14] speziell diesen Trigger prueft.', v_moved, v_deleted;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- MUTATION R: die Regel "owner_id darf nicht null werden" entfernt
-- (Runde 9). Entspricht [D15].
-- ═══════════════════════════════════════════════════════════════
reset role;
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

  -- MUTATION R: die owner_id-null-Regel absichtlich entfernt.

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
drop trigger if exists guard_notes_folders_identity on notes.folders;
create trigger guard_notes_folders_identity before update on notes.folders for each row
when (old.owner_id is distinct from new.owner_id or old.scope is distinct from new.scope
   or old.tenant_id is distinct from new.tenant_id or old.parent_id is distinct from new.parent_id
   or old.ancestor_ids is distinct from new.ancestor_ids or old.id is distinct from new.id
   or old.deleted_at is distinct from new.deleted_at)
execute function notes.guard_folder_identity_columns();

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  -- Bewusst company: bei 'personal' verbietet schon Task 1s Check-Constraint
  -- den fehlenden Eigentuemer, die Stufe bewiese dort nichts.
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('80000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '22222222-2222-2222-2222-222222222222', 'Mutation R Unternehmensordner');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
begin
  update notes.folders set owner_id = null
   where id = '80000000-0000-0000-0000-000000000001';
end;
$$;

reset role;
do $$
declare v_owner uuid; v_cnt int;
begin
  select count(*) into v_cnt from notes.folders
   where id = '80000000-0000-0000-0000-000000000001' and owner_id is null;
  assert v_cnt = 1,
    '[MUTATION R] FEHLGESCHLAGEN: der Ordner haette ohne die Regel eigentuemerlos werden koennen sollen';
  raise notice '[MUTATION R] OK: ohne die Regel macht der Eigentuemer seinen Ordner eigentuemerlos -- danach kann ihn niemand mehr verwalten. Damit ist bewiesen, dass [D15] speziell diese Regel prueft.';
end;
$$;

reset role;
rollback;