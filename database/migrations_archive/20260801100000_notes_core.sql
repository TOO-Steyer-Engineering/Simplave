-- Notizen-Modul: Schema und Tabellen (Stufe 1)
-- File: 20260801100000_notes_core.sql
--
-- Vollstaendiger Tabellensatz inklusive shares und note_links, damit die
-- RLS-Policies in 20260801100100 von Anfang an ihre endgueltige Form haben
-- und in spaeteren Stufen nicht umgeschrieben werden muessen.
--
-- Idempotent.

begin;

create schema if not exists notes;

-- ─────────────────────────────────────────────────────
-- 1) Ordner
-- ─────────────────────────────────────────────────────
create table if not exists notes.folders (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default public.current_tenant_id()
                 references public.tenants(id) on delete cascade,
  parent_id    uuid references notes.folders(id) on delete cascade,
  scope        text not null check (scope in ('personal', 'company')),
  owner_id     uuid references public.profiles(id) on delete set null,
  name         text not null check (char_length(trim(name)) between 1 and 120),
  ancestor_ids uuid[] not null default '{}',
  sort_order   int not null default 100,
  created_at   timestamptz not null default now(),
  created_by   uuid,
  updated_at   timestamptz not null default now(),
  updated_by   uuid,
  deleted_at   timestamptz,
  constraint notes_folders_personal_needs_owner
    check (scope <> 'personal' or owner_id is not null)
);

comment on column notes.folders.ancestor_ids is
  'Vorfahren von der Wurzel abwaerts, Trigger-gepflegt. Ersetzt die rekursive Baumsuche in den RLS-Policies.';

create index if not exists idx_notes_folders_tenant_parent
  on notes.folders (tenant_id, parent_id, sort_order, name);
create index if not exists idx_notes_folders_owner
  on notes.folders (tenant_id, owner_id) where deleted_at is null;
create index if not exists idx_notes_folders_ancestors
  on notes.folders using gin (ancestor_ids);

-- ─────────────────────────────────────────────────────
-- 2) Notizen
-- ─────────────────────────────────────────────────────
create table if not exists notes.notes (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default public.current_tenant_id()
                   references public.tenants(id) on delete cascade,
  folder_id      uuid not null references notes.folders(id) on delete cascade,
  owner_id       uuid not null references public.profiles(id) on delete restrict,
  title          text not null default '' check (char_length(title) <= 200),
  content_html   text not null default '',
  content_text   text not null default '',
  ydoc_state     bytea,
  tags           text[] not null default '{}',
  inherit_shares boolean not null default true,
  search_vector  tsvector generated always as (
                   setweight(to_tsvector('german', coalesce(title, '')), 'A') ||
                   setweight(to_tsvector('german', coalesce(content_text, '')), 'B')
                 ) stored,
  created_at     timestamptz not null default now(),
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  deleted_at     timestamptz
);

comment on column notes.notes.ydoc_state is
  'Yjs-Dokumentzustand, Quelle der Wahrheit. content_html/content_text werden ausschliesslich hieraus abgeleitet.';

comment on column notes.notes.owner_id is
  'on delete restrict: ein Profil mit Notizen kann nicht geloescht werden, solange es Eigentuemer ist. '
  'Eigentum muss zuerst per notes.manage (Eigentumsuebertragung) auf ein anderes Profil uebertragen werden.';

-- Nachtraeglich explizit gesetzt, falls die Tabelle bereits ohne on delete
-- restrict angelegt wurde (create table if not exists aendert keine
-- bestehende Constraint).
alter table notes.notes
  drop constraint if exists notes_owner_id_fkey;
alter table notes.notes
  add constraint notes_owner_id_fkey
  foreign key (owner_id) references public.profiles(id) on delete restrict;

create index if not exists idx_notes_notes_folder
  on notes.notes (tenant_id, folder_id) where deleted_at is null;
create index if not exists idx_notes_notes_owner
  on notes.notes (tenant_id, owner_id) where deleted_at is null;
create index if not exists idx_notes_notes_search
  on notes.notes using gin (search_vector);
create index if not exists idx_notes_notes_tags
  on notes.notes using gin (tags);

-- ─────────────────────────────────────────────────────
-- 3) Versionen
-- ─────────────────────────────────────────────────────
create table if not exists notes.note_versions (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default public.current_tenant_id()
                 references public.tenants(id) on delete cascade,
  note_id      uuid not null references notes.notes(id) on delete cascade,
  label        text check (label is null or char_length(trim(label)) between 1 and 120),
  is_manual    boolean not null default false,
  content_html text not null default '',
  content_text text not null default '',
  ydoc_state   bytea,
  created_at   timestamptz not null default now(),
  created_by   uuid
);

create index if not exists idx_notes_note_versions_note
  on notes.note_versions (note_id, created_at desc);

-- ─────────────────────────────────────────────────────
-- 4) Freigaben (Oberflaeche erst in Stufe 2)
-- ─────────────────────────────────────────────────────
create table if not exists notes.shares (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default public.current_tenant_id()
                 references public.tenants(id) on delete cascade,
  target_type  text not null check (target_type in ('folder', 'note')),
  target_id    uuid not null,
  grantee_type text not null check (grantee_type in ('user', 'role', 'department', 'everyone')),
  grantee_id   uuid,
  permission   text not null check (permission in ('read', 'write')),
  created_at   timestamptz not null default now(),
  created_by   uuid,
  constraint notes_shares_grantee_id_shape
    check ((grantee_type = 'everyone') = (grantee_id is null))
);

create unique index if not exists uq_notes_shares_target_grantee
  on notes.shares (
    target_type,
    target_id,
    grantee_type,
    coalesce(grantee_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
create index if not exists idx_notes_shares_target
  on notes.shares (tenant_id, target_type, target_id);

-- ─────────────────────────────────────────────────────
-- 5) Verknuepfungen (Oberflaeche erst in Stufe 4)
-- ─────────────────────────────────────────────────────
create table if not exists notes.note_links (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default public.current_tenant_id()
                references public.tenants(id) on delete cascade,
  note_id     uuid not null references notes.notes(id) on delete cascade,
  entity_type text not null check (entity_type in (
                'invoice', 'offer', 'order', 'project', 'employee',
                'vendor', 'customer', 'legal_entity', 'site')),
  entity_id   uuid not null,
  created_at  timestamptz not null default now(),
  created_by  uuid
);

create unique index if not exists uq_notes_note_links
  on notes.note_links (note_id, entity_type, entity_id);
create index if not exists idx_notes_note_links_entity
  on notes.note_links (tenant_id, entity_type, entity_id);

-- ─────────────────────────────────────────────────────
-- 6) Anhaenge
-- ─────────────────────────────────────────────────────
create table if not exists notes.note_attachments (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default public.current_tenant_id()
                 references public.tenants(id) on delete cascade,
  note_id      uuid not null references notes.notes(id) on delete cascade,
  file_name    text not null check (char_length(trim(file_name)) between 1 and 255),
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes > 0),
  storage_path text not null,
  uploaded_at  timestamptz not null default now(),
  uploaded_by  uuid
);

create index if not exists idx_notes_note_attachments_note
  on notes.note_attachments (note_id, uploaded_at desc);

-- ─────────────────────────────────────────────────────
-- 7) Schlagwort-Katalog (Oberflaeche erst in Stufe 3)
-- ─────────────────────────────────────────────────────
create table if not exists notes.tags (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null default public.current_tenant_id()
               references public.tenants(id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  color      text not null default 'blue'
               check (color in ('amber', 'blue', 'green', 'red', 'purple', 'gray')),
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_notes_tags_tenant_name
  on notes.tags (tenant_id, lower(name));

-- ─────────────────────────────────────────────────────
-- 8) Favoriten und Verlauf (Oberflaeche erst in Stufe 3)
-- ─────────────────────────────────────────────────────
create table if not exists notes.favorites (
  tenant_id  uuid not null default public.current_tenant_id()
               references public.tenants(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  note_id    uuid not null references notes.notes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create table if not exists notes.recent_views (
  tenant_id uuid not null default public.current_tenant_id()
              references public.tenants(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  note_id   uuid not null references notes.notes(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create index if not exists idx_notes_recent_views_user
  on notes.recent_views (user_id, viewed_at desc);

-- ─────────────────────────────────────────────────────
-- 9) updated_at
-- ─────────────────────────────────────────────────────
drop trigger if exists set_updated_at_notes_folders on notes.folders;
create trigger set_updated_at_notes_folders
before update on notes.folders
for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_notes_notes on notes.notes;
create trigger set_updated_at_notes_notes
before update on notes.notes
for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_notes_tags on notes.tags;
create trigger set_updated_at_notes_tags
before update on notes.tags
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 10) Vorfahrenpflege und Zyklusschutz
-- ─────────────────────────────────────────────────────
create or replace function notes.sync_folder_ancestors()
returns trigger
language plpgsql
as $$
declare
  parent_ancestors uuid[];
  parent_scope     text;
begin
  if new.parent_id is null then
    new.ancestor_ids := '{}';
  else
    -- Zeilensperre auf den Elternordner: verhindert, dass zwei gleichzeitige
    -- Verschiebungen (A unter B, B unter A) sich gegenseitig den alten
    -- ancestor_ids-Stand lesen, beide den Zyklus-Check bestehen und beide
    -- committen koennen. Die zweite Transaktion wartet, bis die erste
    -- committet oder zurueckgerollt hat, und sieht dann den aktuellen Stand.
    select f.ancestor_ids, f.scope
      into parent_ancestors, parent_scope
      from notes.folders f
     where f.id = new.parent_id
       for update;

    if parent_ancestors is null then
      raise exception 'notes: Elternordner % existiert nicht', new.parent_id;
    end if;

    if new.id = any(parent_ancestors) or new.id = new.parent_id then
      raise exception 'notes: Ordner kann nicht in sich selbst verschoben werden';
    end if;

    if parent_scope is distinct from new.scope then
      raise exception 'notes: Bereich des Ordners muss dem Elternordner entsprechen';
    end if;

    new.ancestor_ids := parent_ancestors || new.parent_id;
  end if;

  return new;
end;
$$;

drop trigger if exists sync_ancestors_notes_folders on notes.folders;
create trigger sync_ancestors_notes_folders
before insert or update of parent_id, scope on notes.folders
for each row execute function notes.sync_folder_ancestors();

-- Nachfahren nachziehen, wenn ein Teilbaum verschoben wurde.
create or replace function notes.reindex_folder_descendants()
returns trigger
language plpgsql
as $$
begin
  if new.ancestor_ids is distinct from old.ancestor_ids then
    -- Containment-Form (@>) statt any(): kann idx_notes_folders_ancestors
    -- (GIN) nutzen, any() erzwingt einen Seq Scan ueber notes.folders.
    update notes.folders child
       set parent_id = child.parent_id
     where child.ancestor_ids @> array[new.id];
  end if;
  return null;
end;
$$;

-- "of ancestor_ids" allein wuerde nie feuern: Postgres entscheidet bei
-- spaltenbezogenen Triggern anhand der SET-Liste des SQL-Befehls, nicht
-- danach, welche Spalte ein BEFORE-Trigger nachtraeglich veraendert hat.
-- ancestor_ids wird nur von sync_folder_ancestors() (einem BEFORE-Trigger)
-- geschrieben, nie explizit im SET einer UPDATE-Anweisung. Darum auf
-- parent_id/scope hoeren (das sind die Spalten, die eine echte Verschiebung
-- und der Kaskaden-Touch unten literal setzen); der Vergleich im
-- Funktionsrumpf verhindert unnoetige Kaskaden, wenn sich ancestor_ids
-- trotzdem nicht geaendert hat.
drop trigger if exists reindex_descendants_notes_folders on notes.folders;
create trigger reindex_descendants_notes_folders
after update of parent_id, scope, ancestor_ids on notes.folders
for each row execute function notes.reindex_folder_descendants();

commit;
