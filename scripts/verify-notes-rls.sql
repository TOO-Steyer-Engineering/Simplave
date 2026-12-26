-- Prueft die Notizen-Rechtelogik in zwei Teilen. Laeuft komplett in einer
-- Transaktion und macht am Ende alles rueckgaengig.
--
--   psql "$(node -e "const c=require('./data/runtime-config.json');process.stdout.write(c.database?.databaseUrl??'')")" -v ON_ERROR_STOP=1 -f scripts/verify-notes-rls.sql
--
-- Teil A: alle 16 Faelle aus src/lib/notes/permission-cases.ts gegen die
--         Rechtefunktionen (notes.effective_permission), aufgerufen als
--         privilegierter Skript-Benutzer ueber request.jwt.claims.
-- Teil B: dieselben Regeln gegen die echten RLS-POLICIES, als Rolle
--         "authenticated" mit Rollenwechsel — inkl. der Angriffe, die im
--         Sicherheits-Review (Runde 1) live reproduziert wurden. Teil A
--         allein haette keinen dieser Fehler gefunden, weil er nie eine
--         Policy auswertet (siehe Review-Befund zur Testabdeckung).

begin;

-- ═══════════════════════════════════════════════════════════════
-- Teil A: Rechtefunktionen gegen den vollstaendigen Fallkatalog
-- ═══════════════════════════════════════════════════════════════
do $$
declare
  v_tenant   uuid;
  v_owner    uuid := '11111111-1111-1111-1111-111111111111';
  v_other    uuid := '22222222-2222-2222-2222-222222222222';
  v_role     uuid := '33333333-3333-3333-3333-333333333333'; -- ROLE_SITE_LEAD
  v_dept     uuid := '44444444-4444-4444-4444-444444444444'; -- DEPT_OFFICE
  v_root     uuid := '55555555-5555-5555-5555-555555555555';
  v_sub      uuid := '66666666-6666-6666-6666-666666666666';
  v_note     uuid := '77777777-7777-7777-7777-777777777777';
  v_foreign_folder uuid := '88888888-8888-8888-8888-888888888888';
  v_perm_manage uuid;
  v_result   text;
begin
  select id into v_tenant from public.tenants limit 1;
  if v_tenant is null then
    raise exception 'Kein Mandant vorhanden — zuerst Seed einspielen';
  end if;

  -- public.profiles hat einen after-insert-Trigger, der automatisch einen
  -- hr_core_employees-Datensatz anlegt; dessen user_id verweist per FK auf
  -- auth.users. Ohne passende auth.users-Zeilen wuerde der Trigger scheitern.
  insert into auth.users (
    instance_id, id, aud, role, email,
    email_confirmed_at, created_at, updated_at,
    is_sso_user, is_anonymous
  ) values
    ('00000000-0000-0000-0000-000000000000', v_owner, 'authenticated', 'authenticated',
     'owner@test.local', now(), now(), now(), false, false),
    ('00000000-0000-0000-0000-000000000000', v_other, 'authenticated', 'authenticated',
     'other@test.local', now(), now(), now(), false, false)
  on conflict (id) do nothing;

  insert into public.profiles (id, tenant_id, email, display_name)
       values (v_owner, v_tenant, 'owner@test.local', 'Eigentuemer'),
              (v_other, v_tenant, 'other@test.local', 'Fremde Person')
  on conflict (id) do nothing;

  insert into public.roles (id, tenant_id, name) values (v_role, v_tenant, 'Standortleitung Test')
  on conflict (id) do nothing;

  insert into public.departments (id, tenant_id, name) values (v_dept, v_tenant, 'Buero Test')
  on conflict (id) do nothing;

  -- notes.manage existiert noch nicht in public.permissions (Task 4 legt den
  -- Katalog an) -- fuer den Test hier temporaer selbst anlegen.
  select id into v_perm_manage from public.permissions where key = 'notes.manage';
  if v_perm_manage is null then
    insert into public.permissions (key, description) values ('notes.manage', 'Test-Fixture')
    returning id into v_perm_manage;
  end if;

  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values (v_root, v_tenant, 'company', v_owner, 'Wurzel')
  on conflict (id) do nothing;
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name)
       values (v_sub, v_tenant, v_root, 'company', v_owner, 'Unterordner')
  on conflict (id) do nothing;
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, inherit_shares)
       values (v_note, v_tenant, v_sub, v_owner, 'Testnotiz', true)
  on conflict (id) do nothing;
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values (v_foreign_folder, v_tenant, 'company', v_owner, 'Fremder Ordner')
  on conflict (id) do nothing;

  update notes.folders set scope = 'company' where id in (v_root, v_sub, v_foreign_folder);
  update notes.notes set inherit_shares = true where id = v_note;

  -- Fall 1: Eigentuemer darf schreiben
  delete from notes.shares where tenant_id = v_tenant;
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner)::text, true);
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[1] erwartet write, war %s', v_result);

  -- Fall 2: Fremder ohne Freigabe sieht nichts
  perform set_config('request.jwt.claims', json_build_object('sub', v_other)::text, true);
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[2] erwartet none, war %s', v_result);

  -- Fall 3: notes.manage darf im Unternehmensbereich schreiben
  insert into public.user_permission_overrides (tenant_id, user_id, permission_id, is_granted)
       values (v_tenant, v_other, v_perm_manage, true)
  on conflict (tenant_id, user_id, permission_id) do update set is_granted = true;
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[3] erwartet write, war %s', v_result);

  -- Fall 4: notes.manage sieht fremde persoenliche Notizen nicht (manage
  -- bleibt aktiv gewaehrt -- der Unterschied zu Fall 2 ist ausschliesslich
  -- der Bereichswechsel, nicht das Fehlen jeder Freigabe).
  --
  -- Der neue Identitaets-Trigger (guard_folder_identity_columns, Fix fuer
  -- IMPORTANT 3) laesst scope-Aenderungen nur durch den aktuellen
  -- Eigentuemer zu -- fuer diese Fixtur-Umschaltung daher kurz in dessen
  -- Kontext wechseln, nicht als "v_other" agieren.
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner)::text, true);
  update notes.folders set scope = 'personal' where id in (v_root, v_sub);
  perform set_config('request.jwt.claims', json_build_object('sub', v_other)::text, true);
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[4] erwartet none, war %s', v_result);
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner)::text, true);
  update notes.folders set scope = 'company' where id in (v_root, v_sub);
  perform set_config('request.jwt.claims', json_build_object('sub', v_other)::text, true);
  delete from public.user_permission_overrides where tenant_id = v_tenant and user_id = v_other;

  -- Fall 5: Freigabe an die Person direkt an der Notiz
  delete from notes.shares where tenant_id = v_tenant;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', v_note, 'user', v_other, 'read');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'read', format('[5] erwartet read, war %s', v_result);

  -- Fall 6: Freigabe am direkten Ordner wird geerbt
  delete from notes.shares where tenant_id = v_tenant;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_sub, 'user', v_other, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[6] erwartet write, war %s', v_result);

  -- Fall 7: Freigabe am Vorfahren wird geerbt
  delete from notes.shares where tenant_id = v_tenant;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_root, 'user', v_other, 'read');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'read', format('[7] erwartet read, war %s', v_result);

  -- Fall 8: Vererbung abgeschaltet blendet Ordner-Freigaben aus
  --
  -- inherit_shares ist seit Runde 3 audience-aendernd geschuetzt
  -- (guard_note_identity_columns) -- fuer diese Fixtur-Umschaltung daher
  -- kurz in den Eigentuemer-Kontext wechseln, wie schon bei den
  -- scope-Umschaltungen in Fall 4.
  delete from notes.shares where tenant_id = v_tenant;
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner)::text, true);
  update notes.notes set inherit_shares = false where id = v_note;
  perform set_config('request.jwt.claims', json_build_object('sub', v_other)::text, true);
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_root, 'user', v_other, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[8] erwartet none, war %s', v_result);

  -- Fall 9: Vererbung abgeschaltet laesst Notiz-Freigaben gelten
  delete from notes.shares where tenant_id = v_tenant;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', v_note, 'user', v_other, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[9] erwartet write, war %s', v_result);
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner)::text, true);
  update notes.notes set inherit_shares = true where id = v_note;
  perform set_config('request.jwt.claims', json_build_object('sub', v_other)::text, true);

  -- Fall 10: Rollenfreigabe greift bei passender Rolle
  delete from notes.shares where tenant_id = v_tenant;
  delete from public.user_roles where tenant_id = v_tenant and user_id = v_other;
  insert into public.user_roles (tenant_id, user_id, role_id) values (v_tenant, v_other, v_role);
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_root, 'role', v_role, 'read');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'read', format('[10] erwartet read, war %s', v_result);

  -- Fall 11: Rollenfreigabe greift nicht bei anderer Rolle
  delete from public.user_roles where tenant_id = v_tenant and user_id = v_other;
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[11] erwartet none, war %s', v_result);

  -- Fall 12: Abteilungsfreigabe greift bei passender Abteilung
  delete from notes.shares where tenant_id = v_tenant;
  update public.hr_core_employees set department_id = v_dept where tenant_id = v_tenant and user_id = v_other;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_sub, 'department', v_dept, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[12] erwartet write, war %s', v_result);

  -- Fall 13: Abteilungsfreigabe greift nicht ohne Abteilung
  update public.hr_core_employees set department_id = null where tenant_id = v_tenant and user_id = v_other;
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[13] erwartet none, war %s', v_result);

  -- Fall 14: Unternehmensweite Freigabe gilt fuer alle
  delete from notes.shares where tenant_id = v_tenant;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_root, 'everyone', null, 'read');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'read', format('[14] erwartet read, war %s', v_result);

  -- Fall 15: Hoechste Stufe gewinnt bei mehreren Freigaben
  delete from public.user_roles where tenant_id = v_tenant and user_id = v_other;
  insert into public.user_roles (tenant_id, user_id, role_id) values (v_tenant, v_other, v_role);
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_sub, 'role', v_role, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'write', format('[15] erwartet write, war %s', v_result);

  -- Fall 16: Freigabe an einen fremden Ordner wirkt nicht
  delete from notes.shares where tenant_id = v_tenant;
  delete from public.user_roles where tenant_id = v_tenant and user_id = v_other;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', v_foreign_folder, 'everyone', null, 'write');
  v_result := notes.effective_permission(v_note);
  assert v_result = 'none', format('[16] erwartet none, war %s', v_result);

  -- Aufraeumen fuer Teil B: keine Freigaben/Rollen/Rechte des Angreifers
  -- aus Teil A duerfen in Teil B nachwirken.
  delete from notes.shares where tenant_id = v_tenant;
  delete from public.user_roles where tenant_id = v_tenant and user_id = v_other;
  delete from public.user_permission_overrides where tenant_id = v_tenant and user_id = v_other;

  raise notice 'Teil A: alle 16 Faelle aus permission-cases.ts bestanden.';
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- Teil B: dieselben Regeln als echte RLS-Policies, Rolle "authenticated"
-- ═══════════════════════════════════════════════════════════════
-- Fixtur fuer Teil B: persoenlicher Ordner/Notiz von v_owner, plus eine
-- notes.manage-Berechtigung fuer v_other (den Angreifer) -- angelegt als
-- privilegierter Aufrufer (Tabellenbesitzer umgeht RLS).
do $$
declare
  v_tenant uuid;
  v_perm_manage uuid;
begin
  select id into v_tenant from public.tenants limit 1;

  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999991', v_tenant, 'personal',
               '11111111-1111-1111-1111-111111111111', 'Teil-B persoenlicher Ordner');

  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text)
       values ('99999999-9999-9999-9999-999999999992', v_tenant,
               '99999999-9999-9999-9999-999999999991',
               '11111111-1111-1111-1111-111111111111',
               'Teil-B persoenliche Notiz', 'geheim');

  select id into v_perm_manage from public.permissions where key = 'notes.manage';
  if v_perm_manage is null then
    insert into public.permissions (key, description) values ('notes.manage', 'Test-Fixture')
    returning id into v_perm_manage;
  end if;

  insert into public.user_permission_overrides (tenant_id, user_id, permission_id, is_granted)
       values (v_tenant, '22222222-2222-2222-2222-222222222222', v_perm_manage, true)
  on conflict (tenant_id, user_id, permission_id) do update set is_granted = true;
end;
$$;

-- notes-Schema hat noch keine dauerhaften GRANTs fuer "authenticated"
-- (folgt in Task 4: Berechtigungen/PostgREST). Fuer diesen Test hier
-- temporaer gewaehrt -- durch das abschliessende ROLLBACK folgenlos.
grant usage on schema notes to authenticated;
grant select, insert, update, delete on all tables in schema notes to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- Angreifer (v_other)

-- [B1]/[B2] KRITISCH 1: Grant-to-self ueber notes.shares muss an RLS
-- scheitern -- sowohl auf Notiz- als auch auf Ordnerebene.
do $$
begin
  begin
    insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
         values (public.current_tenant_id(), 'note', '99999999-9999-9999-9999-999999999992',
                 'user', '22222222-2222-2222-2222-222222222222', 'write');
    raise exception 'SICHERHEITSLUECKE [B1]: Selbst-Freigabe (write) auf fremde Notiz wurde nicht abgelehnt';
  exception
    when insufficient_privilege then
      raise notice '[B1] OK: Selbst-Freigabe (write) auf fremde persoenliche Notiz abgelehnt (%).', sqlerrm;
  end;

  begin
    insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
         values (public.current_tenant_id(), 'folder', '99999999-9999-9999-9999-999999999991',
                 'everyone', null, 'write');
    raise exception 'SICHERHEITSLUECKE [B2]: Selbst-Freigabe (everyone/write) auf fremden Ordner wurde nicht abgelehnt';
  exception
    when insufficient_privilege then
      raise notice '[B2] OK: Selbst-Freigabe (everyone/write) auf fremden persoenlichen Ordner abgelehnt (%).', sqlerrm;
  end;
end;
$$;

-- [B3] Nach den abgelehnten Selbst-Freigaben: Angreifer sieht die Notiz
-- weiterhin nicht (0 Zeilen), effective_permission bleibt 'none'.
do $$
declare
  v_rowcount int;
  v_result   text;
begin
  select count(*) into v_rowcount from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_rowcount = 0, format('[B3] erwartet 0 sichtbare Zeilen nach abgelehnter Selbst-Freigabe, war %s', v_rowcount);

  v_result := notes.effective_permission('99999999-9999-9999-9999-999999999992');
  assert v_result = 'none', format('[B3] effective_permission erwartet none, war %s', v_result);

  raise notice '[B3] OK: Angreifer sieht 0 Zeilen, effective_permission = none.';
end;
$$;

-- Eigentuemer gewaehrt dem Angreifer bewusst eine Lesefreigabe (legitimer
-- Weg -- Gegenprobe, dass die Policy nicht schlicht alles blockiert).
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- Eigentuemer

do $$
begin
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (public.current_tenant_id(), 'note', '99999999-9999-9999-9999-999999999992',
               'user', '22222222-2222-2222-2222-222222222222', 'read');
  raise notice '[B4] OK: Eigentuemer kann selbst eine Lesefreigabe eintragen (legitimer Weg funktioniert weiterhin).';
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- zurueck zum Angreifer

-- [B5] KRITISCH 2: notes.manage darf eine fremde persoenliche Notiz auch
-- dann nicht loeschen, wenn sie nur lesend freigegeben ist. Der Angreifer
-- haelt zu diesem Zeitpunkt sowohl notes.manage (Fixtur oben) als auch eine
-- read-Freigabe auf die Notiz.
-- [B6] Mit nur einer read-Freigabe darf der Angreifer die Notiz auch nicht
-- aendern.
do $$
declare
  v_rowcount int;
  v_title    text;
begin
  delete from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  get diagnostics v_rowcount = row_count;
  assert v_rowcount = 0, format('[B5] erwartet 0 geloeschte Zeilen (manage + read-only), war %s', v_rowcount);
  raise notice '[B5] OK: notes.manage-Inhaber konnte fremde persoenliche Notiz mit Lesefreigabe nicht loeschen.';

  update notes.notes set title = 'pwned-durch-read-share' where id = '99999999-9999-9999-9999-999999999992';
  get diagnostics v_rowcount = row_count;
  assert v_rowcount = 0, format('[B6] erwartet 0 geaenderte Zeilen (nur read-Freigabe), war %s', v_rowcount);

  select title into v_title from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_title = 'Teil-B persoenliche Notiz', format('[B6] Titel haette unveraendert bleiben muessen, war %s', v_title);
  raise notice '[B6] OK: Mit nur einer Lesefreigabe konnte der Angreifer die Notiz nicht aendern.';
end;
$$;

-- Eigentuemer stuft die Freigabe auf 'write' hoch (legitimer Weg) --
-- damit sich pruefen laesst, dass selbst ein WRITE-Zugriff die
-- Identitaetsspalten nicht aendern darf (Important 3).
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- Eigentuemer

do $$
begin
  update notes.shares set permission = 'write'
   where target_type = 'note'
     and target_id = '99999999-9999-9999-9999-999999999992'
     and grantee_id = '22222222-2222-2222-2222-222222222222';

  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (public.current_tenant_id(), 'folder', '99999999-9999-9999-9999-999999999991',
               'user', '22222222-2222-2222-2222-222222222222', 'write');

  raise notice '[B7] OK: Eigentuemer stuft Freigaben auf write hoch (legitimer Weg).';
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- zurueck zum Angreifer

-- [B8] Mit WRITE-Freigabe darf der Angreifer normale Spalten aendern
-- (Gegenprobe: write bedeutet write) -- aber [B9]/[B10] duerfen owner_id
-- bzw. scope trotzdem nicht aendern (IMPORTANT 3, Eigentuemer-/
-- Bereichsuebernahme per UPDATE).
--
-- WICHTIG (Review Runde 2, offener Punkt 1): "raise exception '...'" ohne
-- explizites errcode hat SQLSTATE P0001 -- denselben Code, den auch die
-- Trigger von notes.guard_folder_identity_columns()/guard_note_identity_
-- columns() verwenden. Ein "exception when raise_exception" wuerde damit
-- BEIDES fangen: den echten Trigger-Fehler (Angriff abgelehnt) UND den
-- eigenen Luecken-Marker (Angriff ist durchgelaufen) -- und im Erfolgsfall
-- rollt "exception" ausserdem die Subtransaktion zurueck, sodass die
-- nachfolgende assert-Pruefung faelschlich den alten (unveraenderten) Wert
-- sieht und ebenfalls "besteht". Ein Test, der so nicht scheitern kann, ist
-- wertlos -- das war exakt der Befund. Fix: die eigenen Luecken-Marker
-- bekommen ein eigenes, unverwechselbares errcode ('NT001'), das vom
-- "when raise_exception"-Handler (P0001) nicht gefangen wird und daher
-- ungefangen aus dem DO-Block heraus- und das ganze Skript scheitern
-- laesst, wenn ein Angriff doch durchkommt.
do $$
declare
  v_rowcount  int;
  v_owner_id  uuid;
  v_scope     text;
  v_parent    uuid;
  v_folder    uuid;
  v_ancestors uuid[];
begin
  update notes.notes set title = 'von-write-share-geaendert'
   where id = '99999999-9999-9999-9999-999999999992';
  get diagnostics v_rowcount = row_count;
  assert v_rowcount = 1, format('[B8] erwartet 1 geaenderte Zeile mit write-Freigabe, war %s', v_rowcount);
  raise notice '[B8] OK: mit write-Freigabe kann der Angreifer normale Spalten aendern.';

  begin
    update notes.notes
       set owner_id = '22222222-2222-2222-2222-222222222222'
     where id = '99999999-9999-9999-9999-999999999992';
    raise exception 'SICHERHEITSLUECKE [B9]: Angreifer konnte owner_id einer fremden Notiz per UPDATE uebernehmen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B9] OK: Eigentuemeruebernahme per UPDATE abgelehnt (%).', sqlerrm;
  end;

  select owner_id into v_owner_id from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_owner_id = '11111111-1111-1111-1111-111111111111',
    format('[B9] owner_id haette unveraendert bleiben muessen, war %s', v_owner_id);

  begin
    update notes.folders
       set scope = 'company'
     where id = '99999999-9999-9999-9999-999999999991';
    raise exception 'SICHERHEITSLUECKE [B10]: Angreifer konnte scope eines fremden persoenlichen Ordners per UPDATE auf company setzen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B10] OK: Bereichsuebernahme (personal -> company) per UPDATE abgelehnt (%).', sqlerrm;
  end;

  select scope into v_scope from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_scope = 'personal', format('[B10] scope haette personal bleiben muessen, war %s', v_scope);

  -- [B11] IMPORTANT 3 / offener Punkt 3 (Runde 2): Verschieben darf nicht
  -- als Umweg dienen, um die Reichweite fremder Freigaben zu vergroessern.
  -- Der Angreifer legt eine EIGENE persoenliche "Falle" mit einer
  -- everyone/read-Freigabe an (das darf er, es ist sein eigener Ordner)
  -- und versucht dann, den fremden persoenlichen Ordner (auf den er nur
  -- eine write-Freigabe haelt, nicht dessen Eigentuemer ist) darunter zu
  -- haengen. Gelaenge das, waere die fremde Notiz ploetzlich fuer alle
  -- lesbar, ohne dass deren Eigentuemer das je erlaubt haette.
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999995', public.current_tenant_id(), 'personal',
               '22222222-2222-2222-2222-222222222222', 'Angreifer-Falle (everyone/read)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (public.current_tenant_id(), 'folder', '99999999-9999-9999-9999-999999999995',
               'everyone', null, 'read');

  begin
    update notes.folders
       set parent_id = '99999999-9999-9999-9999-999999999995'
     where id = '99999999-9999-9999-9999-999999999991';
    raise exception 'SICHERHEITSLUECKE [B11]: Angreifer konnte fremden persoenlichen Ordner unter eine eigene everyone-Freigabe haengen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B11] OK: Verschieben des fremden Ordners in die Angreifer-Falle abgelehnt (%).', sqlerrm;
  end;

  select parent_id into v_parent from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_parent is null, format('[B11] parent_id haette null (Wurzel) bleiben muessen, war %s', v_parent);

  -- [B16] KRITISCH (Review Runde 4): ancestor_ids ist die Spalte, aus der
  -- folder_permission/effective_permission die Freigabenkette bilden
  -- (ancestor_ids || id). Sie liess sich direkt beschreiben und umging damit
  -- [B11] vollstaendig: Task 1s sync_folder_ancestors haengt an
  -- "before insert or update OF parent_id, scope" und feuert bei einem UPDATE,
  -- dessen SET-Liste nur ancestor_ids nennt, gar nicht -- und die WHEN-Klausel
  -- des Schutz-Triggers kannte ancestor_ids nicht. Derselbe Angreifer wie in
  -- [B11] (nur write-Freigabe auf den fremden Ordner, eigene Falle mit
  -- everyone/read) haengt dem fremden Ordner hier direkt eine erfundene
  -- Vorfahrenkette an, ohne parent_id anzufassen.
  begin
    update notes.folders
       set ancestor_ids = array['99999999-9999-9999-9999-999999999995'::uuid]
     where id = '99999999-9999-9999-9999-999999999991';
    raise exception 'SICHERHEITSLUECKE [B16]: Angreifer konnte ancestor_ids eines fremden Ordners direkt auf die eigene everyone-Falle setzen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B16] OK: direktes Setzen von ancestor_ids am fremden Ordner abgelehnt (%).', sqlerrm;
  end;

  select ancestor_ids into v_ancestors from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_ancestors = '{}'::uuid[],
    format('[B16] ancestor_ids haette leer bleiben muessen, war %s', v_ancestors);

  -- [B18] Der Primaerschluessel gehoert zur selben Klasse wie ancestor_ids:
  -- notes.shares.target_id hat keinen Fremdschluessel, wer die id einer
  -- fremden Zeile auf eine verwaiste, breit freigegebene id umschreiben
  -- koennte, zoege damit eine fremde Freigabe auf fremde Inhalte.
  --
  -- WICHTIG fuer die Aussagekraft dieses Falls: der Angriff scheitert auch
  -- OHNE den Identitaets-Trigger -- dann aber nur als Nebeneffekt davon, dass
  -- Postgres bei UPDATE die SELECT-Policy zusaetzlich als WITH CHECK auf die
  -- neue Zeile anwendet (folder_permission/effective_permission der NEUEN id
  -- liefern 'none', weil die Zeile unter der neuen id im Snapshot nicht
  -- sichtbar ist) -- SQLSTATE 42501 statt P0001. Ein Test, der nur "wurde
  -- abgelehnt" prueft, koennte also nie scheitern. Deshalb wird hier
  -- unterschieden, WER abgelehnt hat: nur die Meldung des Identitaets-
  -- Triggers gilt als Erfolg, ein RLS-Zufallstreffer wird als Luecke
  -- (NT001) gemeldet.
  begin
    update notes.folders
       set id = '99999999-9999-9999-9999-999999999999'
     where id = '99999999-9999-9999-9999-999999999991';
    raise exception 'SICHERHEITSLUECKE [B18]: Angreifer konnte die id eines fremden Ordners umschreiben'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise exception 'SICHERHEITSLUECKE [B18]: id-Aenderung am Ordner wurde nur zufaellig von RLS abgelehnt (%), nicht vom Identitaets-Trigger', sqlerrm
        using errcode = 'NT001';
    when raise_exception then
      if sqlerrm not like '%id eines Ordners ist unveraenderlich%' then
        raise exception 'SICHERHEITSLUECKE [B18]: id-Aenderung am Ordner wurde nicht vom Identitaets-Trigger abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[B18] OK: id-Aenderung am fremden Ordner vom Identitaets-Trigger abgelehnt (%).', sqlerrm;
  end;

  select count(*) into v_rowcount from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_rowcount = 1, format('[B18] Ordner haette unter seiner alten id bleiben muessen, sichtbare Zeilen: %s', v_rowcount);

  begin
    update notes.notes
       set id = '99999999-9999-9999-9999-999999999989'
     where id = '99999999-9999-9999-9999-999999999992';
    raise exception 'SICHERHEITSLUECKE [B18]: Angreifer konnte die id einer fremden Notiz umschreiben'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise exception 'SICHERHEITSLUECKE [B18]: id-Aenderung an der Notiz wurde nur zufaellig von RLS abgelehnt (%), nicht vom Identitaets-Trigger', sqlerrm
        using errcode = 'NT001';
    when raise_exception then
      if sqlerrm not like '%id einer Notiz ist unveraenderlich%' then
        raise exception 'SICHERHEITSLUECKE [B18]: id-Aenderung an der Notiz wurde nicht vom Identitaets-Trigger abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[B18] OK: id-Aenderung an der fremden Notiz vom Identitaets-Trigger abgelehnt (%).', sqlerrm;
  end;

  select count(*) into v_rowcount from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_rowcount = 1, format('[B18] Notiz haette unter ihrer alten id bleiben muessen, sichtbare Zeilen: %s', v_rowcount);

  -- [B13] KRITISCH (Review Runde 3): folder_id ist die Verschiebe-Spalte
  -- EINER NOTIZ (Gegenstueck zu parent_id bei Ordnern) -- effective_permission
  -- leitet die Reichweite einer Notiz aus den Vorfahren IHRES AKTUELLEN
  -- Ordners ab (folders.ancestor_ids || folders.id). Derselbe Angreifer,
  -- der nur eine write-Freigabe auf die fremde Notiz haelt, versucht sie in
  -- die eigene everyone/read-Falle zu verschieben.
  begin
    update notes.notes
       set folder_id = '99999999-9999-9999-9999-999999999995'
     where id = '99999999-9999-9999-9999-999999999992';
    raise exception 'SICHERHEITSLUECKE [B13]: Angreifer konnte fremde Notiz per folder_id in die eigene everyone-Falle verschieben'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B13] OK: Verschieben der fremden Notiz in die Angreifer-Falle abgelehnt (%).', sqlerrm;
  end;

  select folder_id into v_folder from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_folder = '99999999-9999-9999-9999-999999999991',
    format('[B13] folder_id haette unveraendert bleiben muessen, war %s', v_folder);

  raise notice 'Teil B (Angreifer-Seite): alle Angriffe abgelehnt, legitime Wege funktionieren weiterhin.';
end;
$$;

-- [B14] IMPORTANT (Review Runde 3): inherit_shares entscheidet, ob eine
-- Notiz Ordner-Freigaben ueberhaupt erbt -- sie zurueck auf true zu
-- schalten weitet die Reichweite genau wie ein Verschieben. Neue Fixtur:
-- ein Unternehmens-Ordner mit everyone/read-Freigabe, darin eine Notiz mit
-- bewusst abgeschalteter Vererbung, an den Angreifer nur mit einer
-- Notiz-write-Freigabe freigegeben (NICHT notes.manage -- das wird ihm fuer
-- diesen Fall extra entzogen, sonst waere die Aenderung ueber den
-- Unternehmensbereich ohnehin legitim und der Testfall bewiese nichts).
reset role;

do $$
declare
  v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;

  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999994', v_tenant, 'company',
               '11111111-1111-1111-1111-111111111111', 'Teil-B Unternehmensordner (everyone/read)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'folder', '99999999-9999-9999-9999-999999999994', 'everyone', null, 'read');

  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, inherit_shares)
       values ('99999999-9999-9999-9999-999999999997', v_tenant,
               '99999999-9999-9999-9999-999999999994',
               '11111111-1111-1111-1111-111111111111', 'Teil-B Notiz ohne Vererbung', false);
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (v_tenant, 'note', '99999999-9999-9999-9999-999999999997', 'user',
               '22222222-2222-2222-2222-222222222222', 'write');

  delete from public.user_permission_overrides
   where tenant_id = v_tenant and user_id = '22222222-2222-2222-2222-222222222222';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- Angreifer, jetzt ohne notes.manage

do $$
declare
  v_inherit boolean;
begin
  begin
    update notes.notes set inherit_shares = true
     where id = '99999999-9999-9999-9999-999999999997';
    raise exception 'SICHERHEITSLUECKE [B14]: Angreifer konnte inherit_shares einer fremden Notiz per UPDATE einschalten'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[B14] OK: Umschalten von inherit_shares durch reine Notiz-Freigabe abgelehnt (%).', sqlerrm;
  end;

  select inherit_shares into v_inherit from notes.notes where id = '99999999-9999-9999-9999-999999999997';
  assert v_inherit = false, format('[B14] inherit_shares haette false bleiben muessen, war %s', v_inherit);

  raise notice '[B14] OK: inherit_shares blieb false -- eine reine Notiz-Freigabe (ohne notes.manage) reicht nicht, um die Vererbung zu aktivieren.';
end;
$$;

-- notes.manage-Fixtur aus Sauberkeit wiederherstellen (kein weiterer
-- Testfall in diesem Skript braucht sie noch, aber falls spaeter welche
-- angehaengt werden, soll der Ausgangszustand stimmen).
reset role;
do $$
declare
  v_tenant uuid;
  v_perm_manage uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  select id into v_perm_manage from public.permissions where key = 'notes.manage';
  insert into public.user_permission_overrides (tenant_id, user_id, permission_id, is_granted)
       values (v_tenant, '22222222-2222-2222-2222-222222222222', v_perm_manage, true)
  on conflict (tenant_id, user_id, permission_id) do update set is_granted = true;
end;
$$;

-- [B12] Gegenprobe zu [B11]: der EIGENTUEMER darf seinen eigenen Ordner
-- weiterhin legitim verschieben (in einen weiteren eigenen Ordner, auf den
-- er zwangslaeufig Schreibrecht hat) -- der neue Verschiebe-Schutz blockt
-- nicht jede Verschiebung, nur die ohne Autoritaet ueber den Ordner.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- Eigentuemer

do $$
declare
  v_parent    uuid;
  v_ancestors uuid[];
begin
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999996', public.current_tenant_id(), 'personal',
               '11111111-1111-1111-1111-111111111111', 'Eigentuemer Zielordner');

  -- [B17] Gegenprobe zu [B16]: der verschobene Ordner bekommt hier bewusst
  -- einen Teilbaum, damit nicht nur "verschieben klappt noch" geprueft wird,
  -- sondern auch, dass Task 1s Kaskade (reindex_folder_descendants) die
  -- Nachfahren weiterhin korrekt nachzieht -- die neue ancestor_ids-Sperre
  -- darf genau diese Kaskade nicht abwuergen (sie setzt
  -- "set parent_id = child.parent_id", weshalb NEW.ancestor_ids zum
  -- Pruefzeitpunkt noch mit OLD.ancestor_ids uebereinstimmt).
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name)
       values ('99999999-9999-9999-9999-999999999998', public.current_tenant_id(),
               '99999999-9999-9999-9999-999999999991', 'personal',
               '11111111-1111-1111-1111-111111111111', 'Eigentuemer Unterordner');

  update notes.folders
     set parent_id = '99999999-9999-9999-9999-999999999996'
   where id = '99999999-9999-9999-9999-999999999991';

  select parent_id into v_parent from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_parent = '99999999-9999-9999-9999-999999999996',
    format('[B12] Eigentuemer haette eigenen Ordner verschieben koennen duerfen, parent_id war %s', v_parent);

  raise notice '[B12] OK: Eigentuemer kann seinen eigenen Ordner weiterhin legitim verschieben.';

  select ancestor_ids into v_ancestors from notes.folders where id = '99999999-9999-9999-9999-999999999991';
  assert v_ancestors = array['99999999-9999-9999-9999-999999999996'::uuid],
    format('[B17] ancestor_ids des verschobenen Ordners erwartet {...996}, war %s', v_ancestors);

  select ancestor_ids into v_ancestors from notes.folders where id = '99999999-9999-9999-9999-999999999998';
  assert v_ancestors = array['99999999-9999-9999-9999-999999999996'::uuid,
                             '99999999-9999-9999-9999-999999999991'::uuid],
    format('[B17] ancestor_ids des Nachfahren erwartet {...996,...991}, war %s', v_ancestors);

  raise notice '[B17] OK: ancestor_ids wird beim legitimen Verschieben weiterhin korrekt neu berechnet und auf die Nachfahren kaskadiert.';
end;
$$;

-- [B15] Gegenprobe zu [B13]: der EIGENTUEMER darf seine eigene Notiz
-- weiterhin legitim zwischen eigenen Ordnern verschieben.
do $$
declare
  v_folder uuid;
begin
  update notes.notes
     set folder_id = '99999999-9999-9999-9999-999999999996'
   where id = '99999999-9999-9999-9999-999999999992';

  select folder_id into v_folder from notes.notes where id = '99999999-9999-9999-9999-999999999992';
  assert v_folder = '99999999-9999-9999-9999-999999999996',
    format('[B15] Eigentuemer haette eigene Notiz verschieben koennen duerfen, folder_id war %s', v_folder);

  raise notice '[B15] OK: Eigentuemer kann seine eigene Notiz weiterhin legitim verschieben.';
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- Teil C: veraltete Vorfahrenketten und Geister-Ziele (Review Runde 5)
-- ═══════════════════════════════════════════════════════════════
-- Drei gewoehnliche Benutzer, NIEMAND hat notes.manage:
--   A  = 11111111… besitzt R (Unternehmensordner mit everyone/read),
--        darunter F, und R2 (privat, ohne Freigabe)
--   V  = 22222222… haelt eine write-Freigabe auf F und legt darin seinen
--        EIGENEN Unterordner D samt Notiz an
--   T  = 13131313… voellig unbeteiligt
--
-- Der Angriffsweg, den der Review reproduziert hat: A verschiebt F aus R
-- heraus nach R2. Task 1s Kaskade lief unter A's RLS und uebersprang D
-- (A hat darauf nur 'read'), sodass D.ancestor_ids weiterhin auf R zeigte --
-- eine Kette auf einen Ordner, der gar kein Vorfahr mehr ist. Daraus folgten
-- ZWEI echte Rechteausweitungen ohne jede Autoritaet ueber V's Inhalte:
--   [C2] A stuft die alte R-Freigabe von read auf write hoch -> T bekommt
--        Schreibrecht auf V's Notiz.
--   [C4] R wird geloescht; T legt eine neue Zeile unter R's toter id an und
--        gibt sie sich selbst frei -> T ist wieder bei write.
-- Teil C baut genau diese Lage auf und prueft, dass beide Wege tot sind.
reset role;

do $$
declare
  v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;

  insert into auth.users (
    instance_id, id, aud, role, email,
    email_confirmed_at, created_at, updated_at,
    is_sso_user, is_anonymous
  ) values
    ('00000000-0000-0000-0000-000000000000', '13131313-1313-1313-1313-131313131313',
     'authenticated', 'authenticated', 'dritter@test.local', now(), now(), now(), false, false)
  on conflict (id) do nothing;

  insert into public.profiles (id, tenant_id, email, display_name)
       values ('13131313-1313-1313-1313-131313131313', v_tenant, 'dritter@test.local', 'Unbeteiligter T')
  on conflict (id) do nothing;

  -- notes.manage darf hier NIEMAND haben, sonst bewiese der Fall nichts.
  delete from public.user_permission_overrides
   where tenant_id = v_tenant
     and user_id in ('11111111-1111-1111-1111-111111111111',
                     '22222222-2222-2222-2222-222222222222',
                     '13131313-1313-1313-1313-131313131313');
  delete from public.user_roles
   where tenant_id = v_tenant
     and user_id in ('22222222-2222-2222-2222-222222222222',
                     '13131313-1313-1313-1313-131313131313');

  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('e1000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-C R (everyone/read)'),
    ('e1000000-0000-0000-0000-000000000002', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-C R2 (ohne Freigabe)');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name) values
    ('e1000000-0000-0000-0000-000000000003', v_tenant, 'e1000000-0000-0000-0000-000000000001',
     'company', '11111111-1111-1111-1111-111111111111', 'Teil-C F');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'e1000000-0000-0000-0000-000000000001', 'everyone', null, 'read'),
    (v_tenant, 'folder', 'e1000000-0000-0000-0000-000000000003', 'user',
     '22222222-2222-2222-2222-222222222222', 'write');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V

do $$
begin
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name)
       values ('e1000000-0000-0000-0000-000000000004', public.current_tenant_id(),
               'e1000000-0000-0000-0000-000000000003', 'company',
               '22222222-2222-2222-2222-222222222222', 'Teil-C D (gehoert V)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text)
       values ('e1000000-0000-0000-0000-000000000011', public.current_tenant_id(),
               'e1000000-0000-0000-0000-000000000004',
               '22222222-2222-2222-2222-222222222222', 'Teil-C Notiz von V', 'V-Geheimnis');
  raise notice '[C0] OK: V legt mit seiner write-Freigabe einen eigenen Unterordner samt Notiz in A''s Ordner an (legitimer Weg).';
end;
$$;

set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_p text;
begin
  v_p := notes.effective_permission('e1000000-0000-0000-0000-000000000011');
  assert v_p = 'read',
    format('[C0] Fixtur unwirksam: T sollte V''s Notiz ueber die everyone/read-Freigabe an R sehen, war %s', v_p);
  raise notice '[C0] OK: Ausgangslage steht -- T erreicht V''s Notiz ueber die everyone/read-Freigabe an R (%).', v_p;
end;
$$;

-- A verschiebt F aus R heraus nach R2 (legitim: A ist Eigentuemer von F und
-- hat Schreibrecht auf R2).
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A

do $$
begin
  update notes.folders
     set parent_id = 'e1000000-0000-0000-0000-000000000002'
   where id = 'e1000000-0000-0000-0000-000000000003';
end;
$$;

-- [C1] Die Ketten privilegiert nachmessen: D gehoert V, A sieht die Zeile nach
-- dem Verschieben selbst nicht mehr (und soll das auch nicht) -- genau das war
-- der Grund, warum Task 1s Kaskade sie unter A's RLS uebersprang.
reset role;

do $$
declare
  v_f uuid[];
  v_d uuid[];
begin
  select ancestor_ids into v_f from notes.folders where id = 'e1000000-0000-0000-0000-000000000003';
  select ancestor_ids into v_d from notes.folders where id = 'e1000000-0000-0000-0000-000000000004';

  assert v_f = array['e1000000-0000-0000-0000-000000000002'::uuid],
    format('[C1] Kette des verschobenen Ordners erwartet {R2}, war %s', v_f);

  if v_d is distinct from array['e1000000-0000-0000-0000-000000000002'::uuid,
                                'e1000000-0000-0000-0000-000000000003'::uuid] then
    raise exception 'SICHERHEITSLUECKE [C1]: Kaskade unvollstaendig -- die Kette des fremden Nachfahren blieb veraltet: %', v_d
      using errcode = 'NT001';
  end if;

  raise notice '[C1] OK: die Kaskade erreicht auch den Nachfahren einer ANDEREN Person -- Kette jetzt % (keine veraltete Kette).', v_d;
end;
$$;

-- [C2] Ausweitung 1: A stuft die Freigabe am alten Vorfahren R von read auf
-- write hoch. Mit veralteter Kette bekam T dadurch Schreibrecht auf V's Notiz.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A

do $$
begin
  update notes.shares set permission = 'write'
   where target_type = 'folder'
     and target_id = 'e1000000-0000-0000-0000-000000000001'
     and grantee_type = 'everyone';
end;
$$;

set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare
  v_fp   text;
  v_p    text;
  v_rows int;
  v_txt  text;
begin
  v_fp := notes.folder_permission('e1000000-0000-0000-0000-000000000004');
  v_p  := notes.effective_permission('e1000000-0000-0000-0000-000000000011');
  if v_fp <> 'none' or v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [C2]: Hochstufen der Freigabe am alten Vorfahren wirkt weiter (Ordner %, Notiz %)', v_fp, v_p
      using errcode = 'NT001';
  end if;

  update notes.notes set content_text = 'von T ueberschrieben'
   where id = 'e1000000-0000-0000-0000-000000000011';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'SICHERHEITSLUECKE [C2]: T konnte V''s Notiz ueber die veraltete Kette aendern (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;

  raise notice '[C2] OK: Ausweitung ueber den alten Vorfahren tot (Ordner=%, Notiz=%, 0 geaenderte Zeilen).', v_fp, v_p;
end;
$$;

do $$
declare v_txt text;
begin
  set local role postgres;
  select content_text into v_txt from notes.notes where id = 'e1000000-0000-0000-0000-000000000011';
  assert v_txt = 'V-Geheimnis', format('[C2] Inhalt haette unveraendert bleiben muessen, war %s', v_txt);
end;
$$;

-- [C3] A loescht R. Die Freigabe auf R muss mitverschwinden -- vorher war sie
-- unsterblich (can_administer_share_target liefert fuer ein geloeschtes Ziel
-- false, also verbot die Policy auch das Loeschen) und passte weiterhin auf
-- jede Kette, die R's tote id noch enthielt.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A

do $$
declare v_rows int;
begin
  delete from notes.folders where id = 'e1000000-0000-0000-0000-000000000001';
  get diagnostics v_rows = row_count;
  assert v_rows = 1, format('[C3] A haette seinen eigenen Ordner R loeschen koennen muessen, war %s', v_rows);
end;
$$;

reset role;

do $$
declare v_cnt int;
begin
  select count(*) into v_cnt from notes.shares
   where target_type = 'folder' and target_id = 'e1000000-0000-0000-0000-000000000001';
  if v_cnt <> 0 then
    raise exception 'SICHERHEITSLUECKE [C3]: die Freigabe des geloeschten Ordners lebt weiter (% Zeilen)', v_cnt
      using errcode = 'NT001';
  end if;
  raise notice '[C3] OK: mit dem geloeschten Ziel verschwinden auch seine Freigaben (0 Zeilen).';
end;
$$;

-- [C4] Ausweitung 2: T legt eine neue Zeile unter R's toter id an und gibt sie
-- sich selbst mit write frei. Mit veralteter Kette war T damit sofort wieder
-- bei write auf V's Notiz -- aus vollstaendig fehlender Autoritaet heraus.
set local role authenticated;
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_p text;
begin
  insert into notes.folders (id, tenant_id, scope, owner_id, name)
       values ('e1000000-0000-0000-0000-000000000001', public.current_tenant_id(), 'personal',
               '13131313-1313-1313-1313-131313131313', 'Teil-C Phantom unter toter id');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (public.current_tenant_id(), 'folder', 'e1000000-0000-0000-0000-000000000001',
               'user', '13131313-1313-1313-1313-131313131313', 'write');

  v_p := notes.effective_permission('e1000000-0000-0000-0000-000000000011');
  if v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [C4]: Phantom-Vorfahr verschaffte T % auf V''s Notiz', v_p
      using errcode = 'NT001';
  end if;
  raise notice '[C4] OK: eine neue Zeile unter der toten id verschafft T nichts (effective_permission = %).', v_p;
end;
$$;

-- [C5] Der Riegel dagegen unabhaengig geprueft: selbst WENN eine baumelnde
-- Referenz existiert (hier privilegiert gepflanzt, weil sie im regulaeren
-- Betrieb nach [C3] gar nicht mehr entstehen kann), darf kein Aufrufer eine
-- Zeile unter dieser id anlegen.
reset role;

do $$
declare v_tenant uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'e1000000-0000-0000-0000-0000000000ff', 'everyone', null, 'write'),
    (v_tenant, 'note',   'e1000000-0000-0000-0000-0000000000fe', 'everyone', null, 'write');
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
begin
  begin
    insert into notes.folders (id, tenant_id, scope, owner_id, name)
         values ('e1000000-0000-0000-0000-0000000000ff', public.current_tenant_id(), 'personal',
                 '13131313-1313-1313-1313-131313131313', 'Teil-C Phantom-Ordner');
    raise exception 'SICHERHEITSLUECKE [C5]: Ordner liess sich unter einer bereits freigegebenen id anlegen'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise notice '[C5] OK: Ordner unter bereits referenzierter id abgelehnt (%).', sqlerrm;
  end;

  begin
    insert into notes.notes (id, tenant_id, folder_id, owner_id, title)
         values ('e1000000-0000-0000-0000-0000000000fe', public.current_tenant_id(),
                 'e1000000-0000-0000-0000-000000000001',
                 '13131313-1313-1313-1313-131313131313', 'Teil-C Phantom-Notiz');
    raise exception 'SICHERHEITSLUECKE [C5]: Notiz liess sich unter einer bereits freigegebenen id anlegen'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise notice '[C5] OK: Notiz unter bereits referenzierter id abgelehnt (%).', sqlerrm;
  end;
end;
$$;

-- [C6] Eine verwaiste Freigabe muss entfernbar sein -- vorher war sie fuer
-- jeden Nicht-Superuser unloeschbar und wirkte trotzdem weiter.
do $$
declare v_rows int;
begin
  delete from notes.shares where target_id = 'e1000000-0000-0000-0000-0000000000ff';
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'SICHERHEITSLUECKE [C6]: verwaiste Freigabe war nicht entfernbar (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;
  raise notice '[C6] OK: eine verwaiste Freigabe laesst sich von einem gewoehnlichen Benutzer entfernen (% Zeile).', v_rows;
end;
$$;

-- ═══════════════════════════════════════════════════════════════
-- Teil D: Bereichs-Kaskade, Verschiebe-Regel, RETURNING, Loeschen (Runde 6)
-- ═══════════════════════════════════════════════════════════════
-- Fixtur fuer alle Faelle dieses Teils. A = 11111111…, V = 22222222…,
-- T = 13131313… (haelt hier notes.manage, sonst nichts).
reset role;

do $$
declare
  v_tenant uuid;
  v_perm   uuid;
begin
  select id into v_tenant from public.tenants limit 1;
  select id into v_perm from public.permissions where key = 'notes.manage';

  -- T ist der notes.manage-Inhaber dieses Teils; A und V haben nichts.
  delete from public.user_permission_overrides
   where tenant_id = v_tenant
     and user_id in ('11111111-1111-1111-1111-111111111111',
                     '22222222-2222-2222-2222-222222222222',
                     '13131313-1313-1313-1313-131313131313');
  insert into public.user_permission_overrides (tenant_id, user_id, permission_id, is_granted)
       values (v_tenant, '13131313-1313-1313-1313-131313131313', v_perm, true)
  on conflict (tenant_id, user_id, permission_id) do update set is_granted = true;

  -- [D1] Unternehmensbaum von A
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000001', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D P1 (Unternehmenswurzel)');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000002', v_tenant, 'f2000000-0000-0000-0000-000000000001',
     'company', '11111111-1111-1111-1111-111111111111', 'Teil-D P2 (Unterordner)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text) values
    ('f2000000-0000-0000-0000-000000000011', v_tenant, 'f2000000-0000-0000-0000-000000000002',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Notiz von A', 'A-Geheimnis');

  -- [D2] persoenliche Ordner von V
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000003', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Teil-D Dv (gehoert V)'),
    ('f2000000-0000-0000-0000-000000000004', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Teil-D Tv (everyone/write)'),
    ('f2000000-0000-0000-0000-000000000005', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Teil-D Sv (ohne Freigabe)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'f2000000-0000-0000-0000-000000000003', 'user',
     '11111111-1111-1111-1111-111111111111', 'write'),
    (v_tenant, 'folder', 'f2000000-0000-0000-0000-000000000004', 'everyone', null, 'write');

  -- [D4]/[D5] persoenlicher Ordner von A, an V mit write freigegeben
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000006', v_tenant, 'personal',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Ka (gehoert A)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'f2000000-0000-0000-0000-000000000006', 'user',
     '22222222-2222-2222-2222-222222222222', 'write');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text) values
    ('f2000000-0000-0000-0000-000000000014', v_tenant, 'f2000000-0000-0000-0000-000000000006',
     '11111111-1111-1111-1111-111111111111', 'Teil-D eigene Notiz von A', 'A-eigen');

  -- [D5] Unternehmens-Ordner von A, an V mit write freigegeben
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000016', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D P3 (Unternehmen, an V freigegeben)');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'f2000000-0000-0000-0000-000000000016', 'user',
     '22222222-2222-2222-2222-222222222222', 'write');

  -- [D6] fremder Unternehmensordner von A + persoenliche everyone/write-Wurzel von T
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000017', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Unternehmensordner von A'),
    ('f2000000-0000-0000-0000-000000000019', v_tenant, 'personal',
     '13131313-1313-1313-1313-131313131313', 'Teil-D persoenliche Wurzel von T (everyone/write)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text) values
    ('f2000000-0000-0000-0000-000000000018', v_tenant, 'f2000000-0000-0000-0000-000000000017',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Unternehmensnotiz von A', 'A-Unternehmensinhalt');
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission) values
    (v_tenant, 'folder', 'f2000000-0000-0000-0000-000000000019', 'everyone', null, 'write');

  -- [D10] Unternehmensbaum mit einem Unterordner OHNE Eigentuemer
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000020', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Baum mit eigentuemerlosem Kind');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000021', v_tenant, 'f2000000-0000-0000-0000-000000000020',
     'company', null, 'Teil-D Kind ohne Eigentuemer');

  -- [D12] Unternehmenswurzeln von T und A (Komposition aus drei Schritten)
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000022', v_tenant, 'company',
     '13131313-1313-1313-1313-131313131313', 'Teil-D Unternehmenswurzel von T'),
    ('f2000000-0000-0000-0000-000000000023', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Unternehmenswurzel von A'),
    ('f2000000-0000-0000-0000-000000000025', v_tenant, 'company',
     '13131313-1313-1313-1313-131313131313', 'Teil-D reiner T-Baum (Wurzel)');
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000026', v_tenant, 'f2000000-0000-0000-0000-000000000025',
     'company', '13131313-1313-1313-1313-131313131313', 'Teil-D reiner T-Baum (Unterordner)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text) values
    ('f2000000-0000-0000-0000-000000000024', v_tenant, 'f2000000-0000-0000-0000-000000000023',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Notiz von A im eigenen Baum', 'A-Baum-Inhalt'),
    ('f2000000-0000-0000-0000-000000000027', v_tenant, 'f2000000-0000-0000-0000-000000000026',
     '13131313-1313-1313-1313-131313131313', 'Teil-D Notiz von T im eigenen Baum', 'T-Baum-Inhalt');

  -- [D13] Notiz von A in einem an V freigegebenen Unternehmensordner,
  -- mit einer Version und einem Anhang.
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text) values
    ('f2000000-0000-0000-0000-000000000028', v_tenant, 'f2000000-0000-0000-0000-000000000016',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Notiz von A mit Historie', 'Fassung 1');
  insert into notes.note_versions (id, tenant_id, note_id, content_text) values
    ('f2000000-0000-0000-0000-000000000029', v_tenant,
     'f2000000-0000-0000-0000-000000000028', 'Fassung 0');
  insert into notes.note_attachments (id, tenant_id, note_id, file_name, mime_type, size_bytes, storage_path) values
    ('f2000000-0000-0000-0000-000000000030', v_tenant,
     'f2000000-0000-0000-0000-000000000028', 'vertrag.pdf', 'application/pdf', 1234, 'notes/vertrag.pdf');

  -- [D15] Unternehmensordner von A -- bewusst company: bei 'personal' verbietet
  -- schon Task 1s Check-Constraint notes_folders_personal_needs_owner den
  -- fehlenden Eigentuemer, der Fall koennte dort nie fehlschlagen und bewiese
  -- nichts (derselbe Fehler wie beim ersten Entwurf von [D5]).
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000033', v_tenant, 'company',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Unternehmensordner von A fuer [D15]');

  -- [D14] eigene Notiz von V als Umhaenge-Ziel
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000031', v_tenant, 'personal',
     '22222222-2222-2222-2222-222222222222', 'Teil-D Ordner von V (Umhaenge-Ziel)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('f2000000-0000-0000-0000-000000000032', v_tenant, 'f2000000-0000-0000-0000-000000000031',
     '22222222-2222-2222-2222-222222222222', 'Teil-D eigene Notiz von V');

  -- [B18b] leerer Ordner und Notiz von A fuer den Eigentuemer-PK-Tausch
  insert into notes.folders (id, tenant_id, scope, owner_id, name) values
    ('f2000000-0000-0000-0000-000000000008', v_tenant, 'personal',
     '11111111-1111-1111-1111-111111111111', 'Teil-D leerer Ordner von A'),
    ('f2000000-0000-0000-0000-000000000009', v_tenant, 'personal',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Ordner mit Notiz von A');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title) values
    ('f2000000-0000-0000-0000-000000000015', v_tenant, 'f2000000-0000-0000-0000-000000000009',
     '11111111-1111-1111-1111-111111111111', 'Teil-D Notiz fuer PK-Tausch');
end;
$$;

-- ── [D1] Befund L1: Bereichswechsel muss kaskadieren ───────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T (notes.manage)

do $$
declare v_fp text; v_p text;
begin
  v_fp := notes.folder_permission('f2000000-0000-0000-0000-000000000002');
  v_p  := notes.effective_permission('f2000000-0000-0000-0000-000000000011');
  assert v_fp = 'write' and v_p = 'write',
    format('[D1] Fixtur unwirksam: manage sollte im Unternehmensbereich write haben, war % / %', v_fp, v_p);
  raise notice '[D1] OK: Ausgangslage steht -- notes.manage hat im Unternehmensbaum write (Ordner=%, Notiz=%).', v_fp, v_p;
end;
$$;

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A stellt privat

do $$
begin
  update notes.folders set scope = 'personal'
   where id = 'f2000000-0000-0000-0000-000000000001';
end;
$$;

reset role;
do $$
declare v_scope text;
begin
  select scope into v_scope from notes.folders where id = 'f2000000-0000-0000-0000-000000000002';
  if v_scope is distinct from 'personal' then
    raise exception 'SICHERHEITSLUECKE [D1]: Bereichswechsel kaskadiert nicht -- Unterordner steht weiterhin auf %', v_scope
      using errcode = 'NT001';
  end if;
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T erneut

do $$
declare v_fp text; v_p text; v_rows int;
begin
  v_fp := notes.folder_permission('f2000000-0000-0000-0000-000000000002');
  v_p  := notes.effective_permission('f2000000-0000-0000-0000-000000000011');
  if v_fp <> 'none' or v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [D1]: notes.manage erreicht den privatisierten Baum weiterhin (Ordner %, Notiz %)', v_fp, v_p
      using errcode = 'NT001';
  end if;

  update notes.notes set content_text = 'von manage ueberschrieben'
   where id = 'f2000000-0000-0000-0000-000000000011';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'SICHERHEITSLUECKE [D1]: notes.manage konnte die persoenlich gewordene Notiz aendern (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;

  raise notice '[D1] OK: der Bereichswechsel kaskadiert -- notes.manage erreicht den privatisierten Baum nicht mehr (Ordner=%, Notiz=%, 0 geaenderte Zeilen).', v_fp, v_p;
end;
$$;

-- ── [D2] Entschiedenes Modell: der Ordner bestimmt ueber seine Inhalte ──
-- Projektinhaber-Entscheid vom 2026-08-04 (Spec-Commit 37003474): wer seine
-- Notiz in einen fremden Ordner legt, uebergibt deren Sichtbarkeit an dessen
-- Eigentuemer. Die Runde-6-Regel, die genau das verhindern wollte, ist
-- entfallen; an ihre Stelle treten hier POSITIVE Behauptungen, damit ein
-- kuenftiger Review das Verhalten nicht erneut als Luecke meldet.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A legt Notiz in V's Ordner

do $$
begin
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text)
       values ('f2000000-0000-0000-0000-000000000012', public.current_tenant_id(),
               'f2000000-0000-0000-0000-000000000003',
               '11111111-1111-1111-1111-111111111111', 'Teil-D Notiz von A in V''s Ordner', 'A-Inhalt');
  raise notice '[D2] OK: A legt mit V''s write-Freigabe eine eigene Notiz in V''s Ordner (legitimer Weg).';
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V verschiebt seinen Ordner

do $$
declare v_parent uuid;
begin
  update notes.folders set parent_id = 'f2000000-0000-0000-0000-000000000004'
   where id = 'f2000000-0000-0000-0000-000000000003';
  select parent_id into v_parent from notes.folders where id = 'f2000000-0000-0000-0000-000000000003';
  assert v_parent = 'f2000000-0000-0000-0000-000000000004',
    format('[D2] der Eigentuemer haette seinen Ordner verschieben koennen duerfen, parent_id war %s', v_parent);
  raise notice '[D2] OK: V verschiebt seinen eigenen Ordner in einen breiter freigegebenen Baum -- unter dem entschiedenen Modell ausdruecklich erlaubt.';
end;
$$;

set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T, unbeteiligt

do $$
declare v_p text; v_rows int;
begin
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000012');
  if v_p <> 'write' then
    raise exception 'REGRESSION [D2]: unter dem entschiedenen Modell muesste die everyone/write-Freigabe des Zielordners auch fuer die darin liegende fremde Notiz gelten, war %', v_p
      using errcode = 'NT001';
  end if;
  update notes.notes set content_text = 'von T geaendert'
   where id = 'f2000000-0000-0000-0000-000000000012';
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'REGRESSION [D2]: der Zugriff aus der Ordner-Freigabe kam nicht bis zur Notiz durch (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;
  raise notice '[D2] OK: Inhalte folgen ihrem Ordner -- die Freigabe des Zielordners gilt auch fuer die fremde Notiz darin (%).', v_p;
end;
$$;

-- [D2b] Gegenprobe: zurueck in einen freigabefreien Baum nimmt die Reichweite
-- wieder weg -- die Kette wird also wirklich neu ausgewertet, nicht nur weiter.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V

do $$
declare v_parent uuid;
begin
  update notes.folders set parent_id = 'f2000000-0000-0000-0000-000000000005'
   where id = 'f2000000-0000-0000-0000-000000000003';
  select parent_id into v_parent from notes.folders where id = 'f2000000-0000-0000-0000-000000000003';
  assert v_parent = 'f2000000-0000-0000-0000-000000000005',
    format('[D2b] V haette in ein freigabefreies Ziel verschieben koennen duerfen, parent_id war %s', v_parent);
  raise notice '[D2b] OK: Verschieben in ein Ziel ohne Freigaben funktioniert weiterhin.';
end;
$$;

set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_p text;
begin
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000012');
  assert v_p = 'none', format('[D2b] nach dem Zurueckverschieben erwartet none, war %s', v_p);
  raise notice '[D2b] OK: nach dem Zurueckverschieben faellt der Zugriff des Unbeteiligten wieder auf none.';
end;
$$;

-- [D2c] Ebenfalls entschiedenes Modell und deshalb als ERFOLG behauptet: der
-- Ordner-Eigentuemer weitet mit einer Freigabe an seinem Ordner auch die
-- Reichweite fremder Notizen darin.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V, Eigentuemer des Ordners

do $$
begin
  insert into notes.shares (tenant_id, target_type, target_id, grantee_type, grantee_id, permission)
       values (public.current_tenant_id(), 'folder', 'f2000000-0000-0000-0000-000000000003',
               'everyone', null, 'write');
end;
$$;

set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_p text;
begin
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000012');
  if v_p <> 'write' then
    raise exception 'REGRESSION [D2c]: der Ordner-Eigentuemer muss die Reichweite der Inhalte seines Ordners bestimmen koennen, war %', v_p
      using errcode = 'NT001';
  end if;
  raise notice '[D2c] OK: der Ordner-Eigentuemer bestimmt ueber die Reichweite auch der fremden Inhalte in seinem Ordner (%).', v_p;
end;
$$;

-- Aufraeumen, damit die Folgefaelle wieder von einer freigabefreien Lage ausgehen.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';
do $$
begin
  delete from notes.shares
   where target_type = 'folder'
     and target_id = 'f2000000-0000-0000-0000-000000000003'
     and grantee_type = 'everyone';
end;
$$;

-- ── [D3] Befund L3: INSERT ... RETURNING muss fuer den Ersteller gehen ──
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A

do $$
declare v_folder uuid; v_note uuid;
begin
  begin
    insert into notes.folders (tenant_id, scope, owner_id, name)
         values (public.current_tenant_id(), 'personal',
                 '11111111-1111-1111-1111-111111111111', 'Teil-D RETURNING-Ordner')
      returning id into v_folder;
  exception
    when insufficient_privilege then
      raise exception 'BAUBLOCKER [D3]: "insert ... returning" scheitert fuer den Ersteller eines Ordners an RLS (%)', sqlerrm
        using errcode = 'NT001';
  end;
  if v_folder is null then
    raise exception 'BAUBLOCKER [D3]: insert ... returning lieferte keine Ordner-id' using errcode = 'NT001';
  end if;

  begin
    insert into notes.notes (tenant_id, folder_id, owner_id, title)
         values (public.current_tenant_id(), v_folder,
                 '11111111-1111-1111-1111-111111111111', 'Teil-D RETURNING-Notiz')
      returning id into v_note;
  exception
    when insufficient_privilege then
      raise exception 'BAUBLOCKER [D3]: "insert ... returning" scheitert fuer den Ersteller einer Notiz an RLS (%)', sqlerrm
        using errcode = 'NT001';
  end;
  if v_note is null then
    raise exception 'BAUBLOCKER [D3]: insert ... returning lieferte keine Notiz-id' using errcode = 'NT001';
  end if;

  raise notice '[D3] OK: insert ... returning liefert dem Ersteller Ordner-id % und Notiz-id % zurueck.', v_folder, v_note;
end;
$$;

-- ── [D5] Opportunistisch: kein Unterordner ohne Eigentuemer ────────
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V (nur write-Freigabe auf Ka)

-- Bewusst gegen einen UNTERNEHMENS-Ordner: bei scope = 'personal' verbietet
-- schon Task 1s Check-Constraint notes_folders_personal_needs_owner den
-- fehlenden Eigentuemer -- dort koennte der Fall nie fehlschlagen und bewiese
-- nichts. Nur im Unternehmensbereich war die Luecke real.
do $$
begin
  begin
    insert into notes.folders (tenant_id, parent_id, scope, owner_id, name)
         values (public.current_tenant_id(), 'f2000000-0000-0000-0000-000000000016',
                 'company', null, 'Teil-D Ordner ohne Eigentuemer');
    raise exception 'SICHERHEITSLUECKE [D5]: Unternehmens-Unterordner ohne owner_id liess sich anlegen -- nur notes.manage koennte ihn danach loeschen oder freigeben'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise notice '[D5] OK: Unterordner ohne Eigentuemer abgelehnt (%).', sqlerrm;
  end;
end;
$$;

-- ── [D9] Befund S4: deleted_at ist kein Bearbeiten ──────────────────
-- V haelt nur eine write-Freigabe auf A's Ordner Ka und auf die Notiz darin.
-- Bearbeiten ja -- in den Papierkorb legen nein (ab Task 13 ist deleted_at
-- genau das, und die Rettungsmechanik dieser Migration benutzt es bereits).
do $$
declare v_del timestamptz;
begin
  begin
    update notes.folders set deleted_at = now()
     where id = 'f2000000-0000-0000-0000-000000000006';
    raise exception 'SICHERHEITSLUECKE [D9]: write-Freigabe reichte, um einen fremden Ordner in den Papierkorb zu legen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%Papierkorb%' then
        raise exception 'SICHERHEITSLUECKE [D9]: Ordner-deleted_at wurde nicht vom Papierkorb-Zweig abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D9] OK: deleted_at am fremden Ordner mit blosser write-Freigabe abgelehnt (%).', sqlerrm;
  end;

  select deleted_at into v_del from notes.folders where id = 'f2000000-0000-0000-0000-000000000006';
  assert v_del is null, '[D9] deleted_at des Ordners haette null bleiben muessen';

  begin
    update notes.notes set deleted_at = now()
     where id = 'f2000000-0000-0000-0000-000000000014';
    raise exception 'SICHERHEITSLUECKE [D9]: write-Freigabe reichte, um eine fremde Notiz in den Papierkorb zu legen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%Papierkorb%' then
        raise exception 'SICHERHEITSLUECKE [D9]: Notiz-deleted_at wurde nicht vom Papierkorb-Zweig abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D9] OK: deleted_at an der fremden Notiz mit blosser write-Freigabe abgelehnt (%).', sqlerrm;
  end;

  -- Gegenprobe: normales Bearbeiten bleibt erlaubt.
  update notes.notes set content_text = 'von V bearbeitet'
   where id = 'f2000000-0000-0000-0000-000000000014';
  raise notice '[D9] OK: normales Bearbeiten mit write-Freigabe funktioniert weiterhin.';
end;
$$;

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer

do $$
declare v_del timestamptz;
begin
  update notes.notes set deleted_at = now()
   where id = 'f2000000-0000-0000-0000-000000000014';
  select deleted_at into v_del from notes.notes where id = 'f2000000-0000-0000-0000-000000000014';
  assert v_del is not null, '[D9] der Eigentuemer haette deleted_at setzen koennen muessen';
  update notes.notes set deleted_at = null
   where id = 'f2000000-0000-0000-0000-000000000014';
  raise notice '[D9] OK: der Eigentuemer darf seine Notiz weiterhin in den Papierkorb legen und zurueckholen.';
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- zurueck zu V

-- ── [D4] Produktentscheid: fremde Inhalte ueberleben das Loeschen ───
do $$
begin
  -- V legt mit seiner write-Freigabe eigenen Unterordner und eigene Notiz an.
  insert into notes.folders (id, tenant_id, parent_id, scope, owner_id, name)
       values ('f2000000-0000-0000-0000-000000000007', public.current_tenant_id(),
               'f2000000-0000-0000-0000-000000000006', 'personal',
               '22222222-2222-2222-2222-222222222222', 'Teil-D Kv (gehoert V)');
  insert into notes.notes (id, tenant_id, folder_id, owner_id, title, content_text)
       values ('f2000000-0000-0000-0000-000000000013', public.current_tenant_id(),
               'f2000000-0000-0000-0000-000000000006',
               '22222222-2222-2222-2222-222222222222', 'Teil-D Notiz von V', 'V-Inhalt');
end;
$$;

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A loescht seinen Ordner

do $$
declare v_rows int;
begin
  delete from notes.folders where id = 'f2000000-0000-0000-0000-000000000006';
  get diagnostics v_rows = row_count;
  assert v_rows = 1, format('[D4] A haette seinen eigenen Ordner loeschen koennen muessen, war %s', v_rows);
end;
$$;

reset role;
do $$
declare
  v_cnt        int;
  v_deleted    timestamptz;
  v_folder     uuid;
  v_folder_own uuid;
  v_name       text;
  v_parent     uuid;
begin
  -- V's Notiz muss ueberlebt haben, im Papierkorb ihres eigenen Eigentuemers
  select count(*) into v_cnt from notes.notes where id = 'f2000000-0000-0000-0000-000000000013';
  if v_cnt <> 1 then
    raise exception 'SICHERHEITSLUECKE [D4]: die Notiz einer anderen Person wurde beim Ordnerloeschen vernichtet'
      using errcode = 'NT001';
  end if;

  select n.deleted_at, n.folder_id into v_deleted, v_folder
    from notes.notes n where n.id = 'f2000000-0000-0000-0000-000000000013';
  select f.owner_id, f.name into v_folder_own, v_name
    from notes.folders f where f.id = v_folder;
  if v_deleted is null or v_folder_own is distinct from '22222222-2222-2222-2222-222222222222' then
    raise exception 'SICHERHEITSLUECKE [D4]: fremde Notiz liegt nicht im Papierkorb ihres Eigentuemers (deleted_at %, Ordner-Eigentuemer %)', v_deleted, v_folder_own
      using errcode = 'NT001';
  end if;

  -- V's Unterordner muss ueberlebt haben, als Wurzel und markiert
  select count(*) into v_cnt from notes.folders where id = 'f2000000-0000-0000-0000-000000000007';
  if v_cnt <> 1 then
    raise exception 'SICHERHEITSLUECKE [D4]: der Unterordner einer anderen Person wurde beim Ordnerloeschen vernichtet'
      using errcode = 'NT001';
  end if;
  select f.parent_id, f.deleted_at into v_parent, v_deleted
    from notes.folders f where f.id = 'f2000000-0000-0000-0000-000000000007';
  if v_parent is not null or v_deleted is null then
    raise exception 'SICHERHEITSLUECKE [D4]: fremder Unterordner wurde nicht sauber herausgeloest (parent_id %, deleted_at %)', v_parent, v_deleted
      using errcode = 'NT001';
  end if;

  -- die EIGENE Notiz des Loeschenden ist wie bisher mitgeloescht
  select count(*) into v_cnt from notes.notes where id = 'f2000000-0000-0000-0000-000000000014';
  assert v_cnt = 0, '[D4] die eigene Notiz des Loeschenden haette mitgeloescht werden sollen';

  raise notice '[D4] OK: fremde Notiz (%) und fremder Unterordner ueberleben das Loeschen, beide als geloescht markiert im Bereich ihres Eigentuemers; eigene Inhalte des Loeschenden werden weiterhin mitgeloescht.', v_name;
end;
$$;

-- ── [B18b] Eigentuemer-PK-Tausch: jetzt lehnt NUR noch der Trigger ab ──
-- Seit dem L3-Fix sieht der Eigentuemer seine eigene Zeile ohne Kettenabfrage;
-- der RLS-Nebeneffekt aus Runde 4/5 traegt hier also nicht mehr. Damit ist
-- der id-Zweig des Identitaets-Triggers der einzige Ablehner -- faellt er weg,
-- gelingt der Tausch tatsaechlich.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer

do $$
declare v_cnt int;
begin
  begin
    update notes.folders set id = 'f2000000-0000-0000-0000-0000000000a1'
     where id = 'f2000000-0000-0000-0000-000000000008';
    raise exception 'SICHERHEITSLUECKE [B18b]: der Eigentuemer konnte die id seines eigenen Ordners tauschen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%id eines Ordners ist unveraenderlich%' then
        raise exception 'SICHERHEITSLUECKE [B18b]: PK-Tausch am Ordner wurde nicht vom Identitaets-Trigger abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[B18b] OK: Eigentuemer-PK-Tausch am Ordner vom Identitaets-Trigger abgelehnt (%).', sqlerrm;
  end;

  select count(*) into v_cnt from notes.folders where id = 'f2000000-0000-0000-0000-000000000008';
  assert v_cnt = 1, '[B18b] der Ordner haette unter seiner alten id bleiben muessen';

  begin
    update notes.notes set id = 'f2000000-0000-0000-0000-0000000000a2'
     where id = 'f2000000-0000-0000-0000-000000000015';
    raise exception 'SICHERHEITSLUECKE [B18b]: der Eigentuemer konnte die id seiner eigenen Notiz tauschen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%id einer Notiz ist unveraenderlich%' then
        raise exception 'SICHERHEITSLUECKE [B18b]: PK-Tausch an der Notiz wurde nicht vom Identitaets-Trigger abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[B18b] OK: Eigentuemer-PK-Tausch an der Notiz vom Identitaets-Trigger abgelehnt (%).', sqlerrm;
  end;

  select count(*) into v_cnt from notes.notes where id = 'f2000000-0000-0000-0000-000000000015';
  assert v_cnt = 1, '[B18b] die Notiz haette unter ihrer alten id bleiben muessen';
end;
$$;

-- ── [D6] Befund F1: die Nachzug-Ausnahme darf nicht steuerbar sein ──
-- T haelt notes.manage. In EINEM Befehl parent_id auf die eigene
-- persoenliche everyone/write-Wurzel und scope auf 'personal' zu setzen, liess
-- frueher beide Zweige passieren: die Ausnahme fragte den Ordner mit
-- "p.id = NEW.parent_id" ab, also genau den vom selben Befehl gelieferten
-- Wert. Das ist notes.manage, das sich fremde Unternehmensinhalte in den
-- EIGENEN persoenlichen Bereich holt -- der Fall, den der Produktentscheid
-- ausdruecklich nicht deckt.
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T (notes.manage)

do $$
declare v_scope text; v_parent uuid;
begin
  begin
    update notes.folders
       set parent_id = 'f2000000-0000-0000-0000-000000000019',
           scope     = 'personal'
     where id = 'f2000000-0000-0000-0000-000000000017';
    raise exception 'SICHERHEITSLUECKE [D6]: notes.manage konnte einen fremden Unternehmensordner im selben Befehl in den eigenen persoenlichen Baum haengen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[D6] OK: Bereichswechsel + Verschieben im selben Befehl abgelehnt (%).', sqlerrm;
  end;

  select scope, parent_id into v_scope, v_parent
    from notes.folders where id = 'f2000000-0000-0000-0000-000000000017';
  if v_scope is distinct from 'company' or v_parent is not null then
    raise exception 'SICHERHEITSLUECKE [D6]: der fremde Ordner wurde doch veraendert (scope %, parent_id %)', v_scope, v_parent
      using errcode = 'NT001';
  end if;

  -- Und der Bereichswechsel allein bleibt dem Eigentuemer vorbehalten.
  begin
    update notes.folders set scope = 'personal'
     where id = 'f2000000-0000-0000-0000-000000000017';
    raise exception 'SICHERHEITSLUECKE [D6]: notes.manage konnte den Bereich eines fremden Ordners allein umstellen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[D6] OK: auch der blosse Bereichswechsel am fremden Ordner bleibt abgelehnt (%).', sqlerrm;
  end;
end;
$$;

do $$
declare v_p text;
begin
  -- Gegenprobe aus Sicht eines Unbeteiligten: V hat weiterhin nichts.
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', true);
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000018');
  if v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [D6]: Unbeteiligter hat % auf die fremde Unternehmensnotiz', v_p
      using errcode = 'NT001';
  end if;
  raise notice '[D6] OK: die fremde Unternehmensnotiz bleibt fuer Unbeteiligte unerreichbar (%).', v_p;
end;
$$;

-- ── [D7] Befund F2: security-definer-Funktionen sind nicht oeffentlich ──
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V, gewoehnlicher Benutzer

do $$
declare v_id uuid; v_other_tenant uuid;
begin
  select id into v_other_tenant from public.tenants
   where id <> public.current_tenant_id() limit 1;

  begin
    v_id := notes.ensure_rescue_folder(
              coalesce(v_other_tenant, public.current_tenant_id()),
              '11111111-1111-1111-1111-111111111111');
    raise exception 'SICHERHEITSLUECKE [D7]: notes.ensure_rescue_folder war fuer einen gewoehnlichen Benutzer aufrufbar (Ergebnis %)', v_id
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise notice '[D7] OK: notes.ensure_rescue_folder ist fuer authenticated nicht ausfuehrbar (%).', sqlerrm;
  end;

  begin
    perform notes.delete_shares_for_deleted_target();
    raise exception 'SICHERHEITSLUECKE [D7]: eine interne Trigger-Funktion war aufrufbar'
      using errcode = 'NT001';
  exception
    when insufficient_privilege then
      raise notice '[D7] OK: interne Trigger-Funktionen sind fuer authenticated nicht ausfuehrbar (%).', sqlerrm;
  end;

  -- Gegenprobe: die in Policies verwendeten Rechtefunktionen MUESSEN weiterhin
  -- ausfuehrbar sein, sonst waere das ganze Schema unbenutzbar.
  perform notes.folder_permission('f2000000-0000-0000-0000-000000000005');
  perform notes.effective_permission('f2000000-0000-0000-0000-000000000012');
  raise notice '[D7] OK: die in Policies verwendeten Rechtefunktionen bleiben ausfuehrbar.';
end;
$$;

-- ── [D8] Befund F4: der Wartungsmodus ist von aussen nicht ausloesbar ──
do $$
declare v_owner uuid;
begin
  -- Der Angreifer setzt die GUC selbst und benennt exakt die Zielzeile.
  perform set_config('notes.maintenance_rows',
                     'f2000000-0000-0000-0000-000000000016', true);
  if notes.is_internal_maintenance('f2000000-0000-0000-0000-000000000016') then
    raise exception 'SICHERHEITSLUECKE [D8]: der Wartungsmodus liess sich von einer anfrage-gebundenen Sitzung einschalten'
      using errcode = 'NT001';
  end if;

  begin
    update notes.folders set deleted_at = now()
     where id = 'f2000000-0000-0000-0000-000000000016';
    raise exception 'SICHERHEITSLUECKE [D8]: mit selbst gesetzter Wartungs-GUC gelang die Aenderung am fremden Ordner'
      using errcode = 'NT001';
  exception
    when raise_exception then
      raise notice '[D8] OK: trotz selbst gesetzter Wartungs-GUC weiterhin blockiert (%).', sqlerrm;
  end;
  perform set_config('notes.maintenance_rows', '', true);
end;
$$;

-- ── [D10] Befund S5: verstaendliche Meldung statt roher Constraint ──
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer

do $$
declare v_scope text;
begin
  begin
    update notes.folders set scope = 'personal'
     where id = 'f2000000-0000-0000-0000-000000000020';
    raise exception 'FEHLER [D10]: der Bereichswechsel haette am eigentuemerlosen Unterordner scheitern muessen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%hat keinen Eigentuemer%' then
        raise exception 'FEHLER [D10]: erwartet wurde eine Fachmeldung zum eigentuemerlosen Unterordner, kam aber: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D10] OK: verstaendliche Fachmeldung statt roher Constraint (%).', sqlerrm;
  end;

  select scope into v_scope from notes.folders where id = 'f2000000-0000-0000-0000-000000000020';
  assert v_scope = 'company', format('[D10] der Bereich haette company bleiben muessen, war %s', v_scope);
end;
$$;

-- ── [D11] Befund N1: notes.manage darf keine Notiz ins Persoenliche ziehen ──
-- Notizen haben keine scope-Spalte; die Autoritaetspruefung sah nur den
-- AKTUELLEN Ordner der Notiz und nichts schraenkte das ZIEL ein. T (manage)
-- konnte A's Unternehmensnotiz damit in EINEM Befehl in den eigenen
-- persoenlichen everyone/write-Ordner ziehen -- genau die Aneignung, die die
-- Spec ausschliesst.
set local role authenticated;
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T (notes.manage)

do $$
declare v_folder uuid;
begin
  begin
    update notes.notes set folder_id = 'f2000000-0000-0000-0000-000000000019'
     where id = 'f2000000-0000-0000-0000-000000000018';
    raise exception 'SICHERHEITSLUECKE [D11]: notes.manage konnte eine fremde Unternehmensnotiz in den eigenen persoenlichen Ordner ziehen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%Unternehmensbereichs verschoben%' then
        raise exception 'SICHERHEITSLUECKE [D11]: das Verschieben wurde nicht von der Ziel-Bereichsregel abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D11] OK: Notiz-Verschieben per notes.manage in einen persoenlichen Zielordner abgelehnt (%).', sqlerrm;
  end;

  select folder_id into v_folder from notes.notes where id = 'f2000000-0000-0000-0000-000000000018';
  assert v_folder = 'f2000000-0000-0000-0000-000000000017',
    format('[D11] folder_id haette unveraendert bleiben muessen, war %s', v_folder);
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V, ohne Eigentum und ohne manage

do $$
declare v_p text; v_rows int;
begin
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000018');
  if v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [D11]: Unbeteiligter hat % auf die fremde Unternehmensnotiz', v_p
      using errcode = 'NT001';
  end if;
  update notes.notes set content_text = 'von V ueberschrieben'
   where id = 'f2000000-0000-0000-0000-000000000018';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'SICHERHEITSLUECKE [D11]: Unbeteiligter konnte die fremde Notiz aendern (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;
  raise notice '[D11] OK: die fremde Unternehmensnotiz bleibt fuer Unbeteiligte unerreichbar (%).', v_p;
end;
$$;

-- [D11b] Gegenprobe: zwischen UNTERNEHMENS-Ordnern darf notes.manage die
-- Notiz weiterhin verschieben -- die Regel begrenzt das Ziel, nicht die
-- Zustaendigkeit.
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_folder uuid;
begin
  update notes.notes set folder_id = 'f2000000-0000-0000-0000-000000000016'
   where id = 'f2000000-0000-0000-0000-000000000018';
  select folder_id into v_folder from notes.notes where id = 'f2000000-0000-0000-0000-000000000018';
  assert v_folder = 'f2000000-0000-0000-0000-000000000016',
    format('[D11b] notes.manage haette die Notiz zwischen Unternehmensordnern verschieben koennen duerfen, folder_id war %s', v_folder);
  raise notice '[D11b] OK: notes.manage verschiebt eine Unternehmensnotiz weiterhin zwischen Unternehmensordnern.';
end;
$$;

-- ── [D12] Befund N2: die Komposition aus drei erlaubten Schritten ──────
-- Schritt 1 (weiterhin erlaubt): T haengt A's Unternehmensbaum unter den
-- eigenen Unternehmensordner. Schritt 2 (muss jetzt scheitern): T stellt
-- seinen eigenen Ordner auf persoenlich -- die Kaskade wuerde A's Baum
-- mitziehen. Schritt 3 (everyone/write) kommt gar nicht mehr zustande.
do $$
declare v_parent uuid;
begin
  update notes.folders set parent_id = 'f2000000-0000-0000-0000-000000000022'
   where id = 'f2000000-0000-0000-0000-000000000023';
  select parent_id into v_parent from notes.folders where id = 'f2000000-0000-0000-0000-000000000023';
  assert v_parent = 'f2000000-0000-0000-0000-000000000022',
    format('[D12] Schritt 1 (Verschieben im Unternehmensbereich) haette gelingen sollen, parent_id war %s', v_parent);
  raise notice '[D12] OK: Schritt 1 -- notes.manage verschiebt innerhalb des Unternehmensbereichs (weiterhin erlaubt).';
end;
$$;

do $$
declare v_scope text;
begin
  begin
    update notes.folders set scope = 'personal'
     where id = 'f2000000-0000-0000-0000-000000000022';
    raise exception 'SICHERHEITSLUECKE [D12]: T konnte einen Baum mit fremden Inhalten auf persoenlich stellen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%wem alles darin gehoert%' then
        raise exception 'SICHERHEITSLUECKE [D12]: der Bereichswechsel wurde nicht von der Invariante abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D12] OK: Schritt 2 abgelehnt (%).', sqlerrm;
  end;

  select scope into v_scope from notes.folders where id = 'f2000000-0000-0000-0000-000000000022';
  assert v_scope = 'company', format('[D12] der Bereich haette company bleiben muessen, war %s', v_scope);
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V

do $$
declare v_p text;
begin
  v_p := notes.effective_permission('f2000000-0000-0000-0000-000000000024');
  if v_p <> 'none' then
    raise exception 'SICHERHEITSLUECKE [D12]: Unbeteiligter hat % auf A''s Notiz im verschobenen Baum', v_p
      using errcode = 'NT001';
  end if;
  raise notice '[D12] OK: A''s Notiz im verschobenen Baum bleibt fuer Unbeteiligte unerreichbar (%).', v_p;
end;
$$;

-- [D12b] Gegenprobe: einen Baum, in dem ALLES einem selbst gehoert, darf man
-- weiterhin persoenlich stellen -- samt Kaskade.
set local request.jwt.claims = '{"sub":"13131313-1313-1313-1313-131313131313"}'; -- T

do $$
declare v_scope text; v_child text;
begin
  update notes.folders set scope = 'personal'
   where id = 'f2000000-0000-0000-0000-000000000025';
  select scope into v_scope from notes.folders where id = 'f2000000-0000-0000-0000-000000000025';
  select scope into v_child from notes.folders where id = 'f2000000-0000-0000-0000-000000000026';
  assert v_scope = 'personal' and v_child = 'personal',
    format('[D12b] der eigene Baum haette persoenlich werden koennen duerfen (Wurzel %s, Kind %s)', v_scope, v_child);
  raise notice '[D12b] OK: einen Baum, in dem alles einem selbst gehoert, kann man weiterhin persoenlich stellen (Kaskade inbegriffen).';
end;
$$;

-- ── [D13] Befund N3: Versionen und Anhaenge loeschen ist kein Bearbeiten ──
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- V, blosser Bearbeiter

do $$
declare v_rows int; v_cnt int;
begin
  -- Gegenprobe zuerst: anlegen muss ein Bearbeiter duerfen.
  insert into notes.note_versions (tenant_id, note_id, content_text)
       values (public.current_tenant_id(), 'f2000000-0000-0000-0000-000000000028', 'Fassung von V');
  insert into notes.note_attachments (tenant_id, note_id, file_name, mime_type, size_bytes, storage_path)
       values (public.current_tenant_id(), 'f2000000-0000-0000-0000-000000000028',
               'von-v.pdf', 'application/pdf', 99, 'notes/von-v.pdf');
  raise notice '[D13] OK: ein Bearbeiter darf an der fremden Notiz weiterhin Versionen anlegen und Dateien anhaengen.';

  delete from notes.note_versions where note_id = 'f2000000-0000-0000-0000-000000000028';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'SICHERHEITSLUECKE [D13]: ein blosser Bearbeiter konnte die Versionsgeschichte einer fremden Notiz loeschen (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;

  delete from notes.note_attachments where note_id = 'f2000000-0000-0000-0000-000000000028';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'SICHERHEITSLUECKE [D13]: ein blosser Bearbeiter konnte die Anhaenge einer fremden Notiz loeschen (% Zeilen)', v_rows
      using errcode = 'NT001';
  end if;

  select count(*) into v_cnt from notes.note_versions where note_id = 'f2000000-0000-0000-0000-000000000028';
  assert v_cnt = 2, format('[D13] die Versionen haetten erhalten bleiben muessen, waren %s', v_cnt);
  select count(*) into v_cnt from notes.note_attachments where note_id = 'f2000000-0000-0000-0000-000000000028';
  assert v_cnt = 2, format('[D13] die Anhaenge haetten erhalten bleiben muessen, waren %s', v_cnt);

  raise notice '[D13] OK: Versionsgeschichte und Anhaenge der fremden Notiz sind fuer einen blossen Bearbeiter unloeschbar.';
end;
$$;

-- ── [D14] Runde 9: note_id eines Anhangs ist eine Identitaetsspalte ──
-- Die Loesch-Autoritaet aus [D13] war in zwei Schritten zu umgehen: erst den
-- Anhang der fremden Notiz auf die EIGENE Notiz umhaengen (dort ist man
-- Eigentuemer), dann loeschen. Deshalb ist note_id jetzt unveraenderlich --
-- einen Anhang von seiner Notiz zu loesen ist von seinem Loeschen nicht zu
-- unterscheiden. Geprueft wird am UPDATE, also am Schritt, der scheitern muss.
do $$
declare v_hier int; v_dort int;
begin
  begin
    update notes.note_attachments set note_id = 'f2000000-0000-0000-0000-000000000032'
     where note_id = 'f2000000-0000-0000-0000-000000000028';
    raise exception 'SICHERHEITSLUECKE [D14]: ein Bearbeiter konnte die Anhaenge einer fremden Notiz auf die eigene Notiz umhaengen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%andere Notiz umgehaengt%' then
        raise exception 'SICHERHEITSLUECKE [D14]: das Umhaengen wurde nicht vom Identitaets-Trigger abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D14] OK: Umhaengen eines fremden Anhangs abgelehnt (%).', sqlerrm;
  end;

  select count(*) into v_hier from notes.note_attachments
   where note_id = 'f2000000-0000-0000-0000-000000000028';
  select count(*) into v_dort from notes.note_attachments
   where note_id = 'f2000000-0000-0000-0000-000000000032';
  if v_hier <> 2 or v_dort <> 0 then
    raise exception 'SICHERHEITSLUECKE [D14]: Anhaenge haben die Notiz gewechselt (Quelle %, Ziel %)', v_hier, v_dort
      using errcode = 'NT001';
  end if;
end;
$$;

-- [D14b] Die Regel gilt bewusst auch fuer den Eigentuemer: note_id ist
-- unveraenderlich, nicht bloss "nur mit genug Rechten aenderbar". Stufe 1
-- kennt kein "Anhang verschieben"; wer eine Datei woanders braucht, haengt sie
-- dort an und loescht sie hier -- beides mit bereits geprueften Rechten.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer der Notiz

do $$
begin
  begin
    update notes.note_attachments set note_id = 'f2000000-0000-0000-0000-000000000032'
     where note_id = 'f2000000-0000-0000-0000-000000000028';
    raise exception 'FEHLER [D14b]: note_id liess sich vom Eigentuemer aendern -- die Spalte sollte unveraenderlich sein'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%andere Notiz umgehaengt%' then
        raise exception 'FEHLER [D14b]: erwartet wurde die Unveraenderlichkeits-Meldung, kam aber: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D14b] OK: note_id ist auch fuer den Eigentuemer unveraenderlich (%).', sqlerrm;
  end;
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}'; -- zurueck zu V

-- [D13b] Gegenprobe: an der EIGENEN Notiz darf derselbe Benutzer beides
-- anlegen UND wieder loeschen.
do $$
declare v_folder uuid; v_note uuid; v_rows int;
begin
  insert into notes.folders (tenant_id, scope, owner_id, name)
       values (public.current_tenant_id(), 'personal',
               '22222222-2222-2222-2222-222222222222', 'Teil-D eigener Ordner von V')
    returning id into v_folder;
  insert into notes.notes (tenant_id, folder_id, owner_id, title)
       values (public.current_tenant_id(), v_folder,
               '22222222-2222-2222-2222-222222222222', 'Teil-D eigene Notiz von V')
    returning id into v_note;

  insert into notes.note_versions (tenant_id, note_id, content_text)
       values (public.current_tenant_id(), v_note, 'eigene Fassung');
  insert into notes.note_attachments (tenant_id, note_id, file_name, mime_type, size_bytes, storage_path)
       values (public.current_tenant_id(), v_note, 'eigen.pdf', 'application/pdf', 42, 'notes/eigen.pdf');

  delete from notes.note_versions where note_id = v_note;
  get diagnostics v_rows = row_count;
  assert v_rows = 1, format('[D13b] die eigene Version haette geloescht werden koennen sollen, waren %s Zeilen', v_rows);

  delete from notes.note_attachments where note_id = v_note;
  get diagnostics v_rows = row_count;
  assert v_rows = 1, format('[D13b] der eigene Anhang haette geloescht werden koennen sollen, waren %s Zeilen', v_rows);

  raise notice '[D13b] OK: an der eigenen Notiz bleiben Anlegen und Loeschen von Versionen und Anhaengen moeglich.';
end;
$$;

-- [D13c] Gegenprobe: der Eigentuemer raeumt seine eigene Notiz auf.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer

do $$
declare v_rows int;
begin
  delete from notes.note_versions where note_id = 'f2000000-0000-0000-0000-000000000028';
  get diagnostics v_rows = row_count;
  assert v_rows = 2, format('[D13c] der Eigentuemer haette seine Versionen loeschen koennen sollen, waren %s Zeilen', v_rows);

  delete from notes.note_attachments where note_id = 'f2000000-0000-0000-0000-000000000028';
  get diagnostics v_rows = row_count;
  assert v_rows = 2, format('[D13c] der Eigentuemer haette seine Anhaenge loeschen koennen sollen, waren %s Zeilen', v_rows);

  raise notice '[D13c] OK: der Eigentuemer darf Versionen und Anhaenge seiner Notiz weiterhin loeschen.';
end;
$$;

-- ── [D15] Runde 9: ein Ordner darf seinen Eigentuemer nicht verlieren ──
-- Bisher verbot der Guard nur die Uebertragung durch Fremde -- der
-- Eigentuemer selbst konnte owner_id auf null setzen und einen Ordner
-- hinterlassen, den niemand mehr verwalten, freigeben oder loeschen kann.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}'; -- A, Eigentuemer

do $$
declare v_owner uuid;
begin
  begin
    update notes.folders set owner_id = null
     where id = 'f2000000-0000-0000-0000-000000000033';
    raise exception 'SICHERHEITSLUECKE [D15]: der Eigentuemer konnte seinen Ordner eigentuemerlos machen'
      using errcode = 'NT001';
  exception
    when raise_exception then
      if sqlerrm not like '%Eigentuemer nicht verlieren%' then
        raise exception 'SICHERHEITSLUECKE [D15]: das Leeren von owner_id wurde nicht von der neuen Regel abgelehnt, sondern durch: %', sqlerrm
          using errcode = 'NT001';
      end if;
      raise notice '[D15] OK: owner_id auf null setzen abgelehnt (%).', sqlerrm;
  end;

  select owner_id into v_owner from notes.folders where id = 'f2000000-0000-0000-0000-000000000033';
  assert v_owner = '11111111-1111-1111-1111-111111111111',
    format('[D15] owner_id haette unveraendert bleiben muessen, war %s', v_owner);

  -- Gegenprobe: die Uebertragung an eine andere Person bleibt moeglich.
  update notes.folders set owner_id = '22222222-2222-2222-2222-222222222222'
   where id = 'f2000000-0000-0000-0000-000000000033';
end;
$$;

-- Privilegiert nachmessen: nach der Uebergabe gehoert der persoenliche Ordner
-- V, der bisherige Eigentuemer A sieht ihn also gerade nicht mehr.
reset role;
do $$
declare v_owner uuid;
begin
  select owner_id into v_owner from notes.folders where id = 'f2000000-0000-0000-0000-000000000033';
  assert v_owner = '22222222-2222-2222-2222-222222222222',
    format('[D15] die Uebertragung haette gelingen muessen, owner_id war %s', v_owner);
  raise notice '[D15] OK: uebertragen statt leeren -- der Eigentuemer kann den Ordner weiterhin an eine andere Person uebergeben.';
end;
$$;

reset role;
rollback;