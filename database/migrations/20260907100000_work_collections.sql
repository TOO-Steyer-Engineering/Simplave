-- Team-Sammlungen (Stufe 1): Tabellen, Berechtigungen, RLS
-- File: 20260907100000_work_collections.sql
--
-- Sammlungen als Klammer fuer Notizen, Aufgaben, Projekt-Dokumente usw.
-- Mitglieder analog notes.shares; Zugriff zentral ueber can_access_work_collection().
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Tabellen
-- ─────────────────────────────────────────────────────

create table if not exists public.work_collections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists public.work_collection_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  collection_id uuid not null references public.work_collections(id) on delete cascade,
  grantee_type text not null check (grantee_type in ('user', 'role', 'department', 'everyone')),
  grantee_id uuid,
  permission text not null check (permission in ('read', 'write'))
);

create unique index if not exists work_collection_members_grantee_uidx
  on public.work_collection_members (collection_id, grantee_type, grantee_id)
  where grantee_id is not null;

create unique index if not exists work_collection_members_everyone_uidx
  on public.work_collection_members (collection_id)
  where grantee_type = 'everyone';

create table if not exists public.work_collection_projects (
  collection_id uuid not null references public.work_collections(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  primary key (collection_id, project_id)
);

create table if not exists public.work_collection_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  collection_id uuid not null references public.work_collections(id) on delete cascade,
  item_type text not null check (item_type in (
    'note', 'note_folder', 'task', 'project_document', 'file_folder'
  )),
  item_id text not null,
  sort_order int not null default 100,
  added_by uuid not null,
  added_at timestamptz not null default now(),
  unique (collection_id, item_type, item_id)
);

-- ─────────────────────────────────────────────────────
-- 2) updated_at
-- ─────────────────────────────────────────────────────

drop trigger if exists set_updated_at_work_collections on public.work_collections;
create trigger set_updated_at_work_collections
before update on public.work_collections
for each row execute function public.set_updated_at();

create or replace function public.work_collections_preserve_created_by()
returns trigger
language plpgsql
as $$
begin
  new.created_by := old.created_by;
  return new;
end;
$$;

drop trigger if exists work_collections_preserve_created_by on public.work_collections;
create trigger work_collections_preserve_created_by
before update on public.work_collections
for each row execute function public.work_collections_preserve_created_by();

-- ─────────────────────────────────────────────────────
-- 3) Owner-Member beim Anlegen
-- ─────────────────────────────────────────────────────

create or replace function public.work_collections_add_owner_member()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.work_collection_members (
    tenant_id, collection_id, grantee_type, grantee_id, permission
  ) values (
    new.tenant_id, new.id, 'user', new.created_by, 'write'
  );
  return new;
end;
$$;

drop trigger if exists work_collections_add_owner_member on public.work_collections;
create trigger work_collections_add_owner_member
after insert on public.work_collections
for each row execute function public.work_collections_add_owner_member();

-- ─────────────────────────────────────────────────────
-- 4) Zugriffsfunktion (einzige Quelle fuer RLS-Policies)
-- ─────────────────────────────────────────────────────

create or replace function public.can_access_work_collection(
  p_collection_id uuid,
  p_need_write boolean
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with wc as (
    select id, tenant_id, created_by, archived_at
      from public.work_collections
     where id = p_collection_id
       and tenant_id = public.current_tenant_id()
  )
  select case
    when not exists (select 1 from wc) then false
    when public.has_permission('collections.manage') then
      case when p_need_write then (select archived_at is null from wc) else true end
    when (select created_by from wc) = auth.uid() then
      case when p_need_write then (select archived_at is null from wc) else true end
    when p_need_write and (select archived_at is not null from wc) then false
    else coalesce((
      select case
        when count(*) = 0 then false
        when p_need_write then bool_or(m.permission = 'write')
        else true
      end
        from public.work_collection_members m, wc
       where m.collection_id = wc.id
         and m.tenant_id = wc.tenant_id
         and case m.grantee_type
               when 'everyone' then true
               when 'user' then m.grantee_id = auth.uid()
               when 'role' then exists (
                 select 1 from public.user_roles ur
                  where ur.user_id = auth.uid()
                    and ur.tenant_id = public.current_tenant_id()
                    and ur.role_id = m.grantee_id)
               when 'department' then exists (
                 select 1 from public.hr_core_employees e
                  where e.id = public.current_employee_id()
                    and e.department_id = m.grantee_id)
               else false
             end
    ), false)
  end;
$$;

comment on function public.can_access_work_collection(uuid, boolean) is
  'Prueft Lese- oder Schreibzugriff auf eine Team-Sammlung (Eigentuemer, collections.manage, Mitgliedschaft). Archivierte Sammlungen: nur Lesen.';

-- ─────────────────────────────────────────────────────
-- 5) Berechtigungen und Rollenmatrix
-- ─────────────────────────────────────────────────────

insert into public.permissions (key, description)
values
  ('collections.read', 'Team-Sammlungen im Alltag sehen (RLS filtert auf Mitgliedschaft)'),
  ('collections.write', 'Team-Sammlungen anlegen und in freigegebenen Sammlungen arbeiten'),
  ('collections.manage', 'Alle Team-Sammlungen des Mandanten verwalten')
on conflict (key) do nothing;

create or replace function public.role_permission_matrix()
returns table (role_key text, permission_key text)
language sql
immutable
as $$
  values
    -- IT/Admin: Systemverwaltung. Behaelt die historisch vergebenen
    -- Schreibrechte auf Finanzen und HR — bewusst nichts entzogen.
    ('it_admin', 'users.manage'), ('it_admin', 'roles.manage'),
    ('it_admin', 'settings.manage'), ('it_admin', 'custom_fields.manage'),
    ('it_admin', 'audit.read'), ('it_admin', 'plus.manage'),
    ('it_admin', 'documents.platform.read'), ('it_admin', 'documents.platform.manage'),
    ('it_admin', 'mail.read'), ('it_admin', 'mail.write'), ('it_admin', 'mail.manage'),
    ('it_admin', 'calendar.read'), ('it_admin', 'contacts.read'),
    ('it_admin', 'projects.read'), ('it_admin', 'projects.write'),
    ('it_admin', 'finance.read'), ('it_admin', 'finance.write'),
    ('it_admin', 'hr.read'), ('it_admin', 'hr.write'),
    ('it_admin', 'crm.read'), ('it_admin', 'inventory.read'),
    ('it_admin', 'ai.assist'),
    ('it_admin', 'notes.read'), ('it_admin', 'notes.write'), ('it_admin', 'notes.manage'),
    ('it_admin', 'collections.read'), ('it_admin', 'collections.write'), ('it_admin', 'collections.manage'),
    ('it_admin', 'files.read'), ('it_admin', 'files.write'),
    ('it_admin', 'files.share'), ('it_admin', 'files.manage'),
    ('it_admin', 'notifications.write'),

    -- Geschaeftsfuehrung: fachlich alles, ohne Systemverwaltung.
    ('gf', 'projects.manage'), ('gf', 'projects.read'), ('gf', 'projects.write'),
    ('gf', 'projects.sitelog.read'), ('gf', 'projects.sitelog.write'),
    ('gf', 'finance.manage'), ('gf', 'finance.read'), ('gf', 'finance.write'),
    ('gf', 'hr.manage'), ('gf', 'hr.read'), ('gf', 'hr.write'),
    ('gf', 'crm.manage'), ('gf', 'crm.read'), ('gf', 'crm.write'),
    ('gf', 'inventory.read'), ('gf', 'inventory.write'),
    ('gf', 'mail.read'), ('gf', 'mail.write'),
    ('gf', 'calendar.read'), ('gf', 'calendar.write'),
    ('gf', 'contacts.read'), ('gf', 'contacts.write'),
    ('gf', 'documents.platform.read'), ('gf', 'audit.read'),
    ('gf', 'ai.assist'),
    ('gf', 'notes.read'), ('gf', 'notes.write'), ('gf', 'notes.manage'),
    ('gf', 'collections.read'), ('gf', 'collections.write'), ('gf', 'collections.manage'),
    ('gf', 'files.read'), ('gf', 'files.write'),
    ('gf', 'files.share'), ('gf', 'files.manage'),
    ('gf', 'notifications.write'),

    -- HR: hatte bisher NICHTS, nicht einmal Lesezugriff auf Personaldaten.
    ('hr', 'hr.manage'), ('hr', 'hr.read'), ('hr', 'hr.write'),
    ('hr', 'projects.read'),
    ('hr', 'mail.read'), ('hr', 'mail.write'),
    ('hr', 'calendar.read'), ('hr', 'contacts.read'),
    ('hr', 'documents.platform.read'),
    ('hr', 'ai.assist'),
    ('hr', 'notes.read'), ('hr', 'notes.write'),
    ('hr', 'collections.read'), ('hr', 'collections.write'),
    ('hr', 'files.read'), ('hr', 'files.write'), ('hr', 'files.share'),
    ('hr', 'notifications.write'),

    -- Finance
    ('finance', 'finance.manage'), ('finance', 'finance.read'), ('finance', 'finance.write'),
    ('finance', 'projects.read'), ('finance', 'crm.read'),
    ('finance', 'mail.read'), ('finance', 'mail.write'),
    ('finance', 'calendar.read'), ('finance', 'contacts.read'),
    ('finance', 'documents.platform.read'),
    ('finance', 'ai.assist'),
    ('finance', 'notes.read'), ('finance', 'notes.write'),
    ('finance', 'collections.read'), ('finance', 'collections.write'),
    ('finance', 'files.read'), ('finance', 'files.write'), ('finance', 'files.share'),

    -- Office/Innendienst
    ('office', 'crm.read'), ('office', 'crm.write'),
    ('office', 'contacts.read'), ('office', 'contacts.write'),
    ('office', 'calendar.read'), ('office', 'calendar.write'),
    ('office', 'mail.read'), ('office', 'mail.write'),
    ('office', 'inventory.read'), ('office', 'inventory.write'),
    ('office', 'projects.read'), ('office', 'finance.read'),
    ('office', 'documents.platform.read'),
    ('office', 'ai.assist'),
    ('office', 'notes.read'), ('office', 'notes.write'),
    ('office', 'collections.read'), ('office', 'collections.write'),
    ('office', 'files.read'), ('office', 'files.write'), ('office', 'files.share'),

    -- Projektleiter: fuehrt Projekte inkl. Bautagebuch.
    ('project_lead', 'projects.manage'), ('project_lead', 'projects.read'),
    ('project_lead', 'projects.write'),
    ('project_lead', 'projects.sitelog.read'), ('project_lead', 'projects.sitelog.write'),
    ('project_lead', 'projects.sitelog.manage'), ('project_lead', 'sitelog.templates.manage'),
    ('project_lead', 'crm.read'), ('project_lead', 'finance.read'),
    ('project_lead', 'inventory.read'),
    ('project_lead', 'mail.read'), ('project_lead', 'mail.write'),
    ('project_lead', 'calendar.read'), ('project_lead', 'calendar.write'),
    ('project_lead', 'contacts.read'), ('project_lead', 'documents.platform.read'),
    ('project_lead', 'ai.assist'),
    ('project_lead', 'notes.read'), ('project_lead', 'notes.write'),
    ('project_lead', 'collections.read'), ('project_lead', 'collections.write'),
    ('project_lead', 'files.read'), ('project_lead', 'files.write'),
    ('project_lead', 'files.share'),

    -- Bauleiter/Polier: Baustelle und Bautagebuch — fehlte bisher komplett.
    ('site_manager', 'projects.read'), ('site_manager', 'projects.write'),
    ('site_manager', 'projects.sitelog.read'), ('site_manager', 'projects.sitelog.write'),
    ('site_manager', 'inventory.read'), ('site_manager', 'inventory.write'),
    ('site_manager', 'mail.read'), ('site_manager', 'mail.write'),
    ('site_manager', 'calendar.read'), ('site_manager', 'contacts.read'),
    ('site_manager', 'documents.platform.read'),
    ('site_manager', 'ai.assist'),
    ('site_manager', 'notes.read'), ('site_manager', 'notes.write'),
    ('site_manager', 'collections.read'), ('site_manager', 'collections.write'),
    ('site_manager', 'files.read'), ('site_manager', 'files.write'),
    ('site_manager', 'files.share'),

    -- Mitarbeiter: eigener Arbeitsbereich.
    ('employee', 'projects.read'),
    ('employee', 'mail.read'),
    ('employee', 'calendar.read'), ('employee', 'contacts.read'),
    ('employee', 'documents.platform.read'),
    ('employee', 'ai.assist'),
    ('employee', 'notes.read'), ('employee', 'notes.write'),
    ('employee', 'collections.read'), ('employee', 'collections.write'),
    ('employee', 'files.read'), ('employee', 'files.write'), ('employee', 'files.share');
$$;

comment on function public.role_permission_matrix() is
  'Einzige Quelle der Wahrheit fuer Rolle->Berechtigung. Neue Berechtigungen hier eintragen und apply_role_permission_matrix() aufrufen.';

select public.apply_role_permission_matrix();

create or replace function public.get_user_access(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_result jsonb := '[]'::jsonb;
  v_perm record;
  v_granted boolean;
  v_source text;
begin
  if not public.has_permission('roles.manage') then
    raise exception 'roles.manage required';
  end if;

  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    return '[]'::jsonb;
  end if;

  for v_perm in
    select p.id, p.key
    from public.permissions p
    where p.key ~ '^(crm|projects|finance|inventory|hr|mail|settings|roles|users|audit|documents|ai|plus|templates|notifications|collections)\.'
       or p.key in (
         'crm.read','crm.write','crm.manage',
         'projects.read','projects.write','projects.manage',
         'finance.read','finance.write','finance.manage',
         'inventory.read','inventory.write','inventory.manage',
         'hr.read','hr.write','hr.manage',
         'mail.read','mail.write','mail.manage'
       )
    order by p.key
  loop
    v_source := 'none';
    v_granted := false;

    if exists (
      select 1
      from public.user_permission_overrides upo
      where upo.user_id = p_user_id
        and upo.tenant_id = v_tenant
        and upo.permission_id = v_perm.id
        and upo.is_granted = false
        and (upo.valid_until is null or upo.valid_until > now())
    ) then
      v_granted := false;
      v_source := 'override_deny';
    elsif exists (
      select 1
      from public.user_permission_overrides upo
      where upo.user_id = p_user_id
        and upo.tenant_id = v_tenant
        and upo.permission_id = v_perm.id
        and upo.is_granted = true
        and (upo.valid_until is null or upo.valid_until > now())
    ) then
      v_granted := true;
      v_source := 'override_grant';
    elsif exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      join public.role_permissions rp on rp.role_id = r.id
      where ur.user_id = p_user_id
        and ur.tenant_id = v_tenant
        and r.tenant_id = v_tenant
        and rp.permission_id = v_perm.id
    ) then
      v_granted := true;
      v_source := 'role';
    end if;

    v_result := v_result || jsonb_build_array(
      jsonb_build_object(
        'permission_key', v_perm.key,
        'permission_id', v_perm.id,
        'granted', v_granted,
        'source', v_source
      )
    );
  end loop;

  return v_result;
end;
$$;

grant execute on function public.get_user_access(uuid) to authenticated;

-- ─────────────────────────────────────────────────────
-- 6) GRANTs
-- ─────────────────────────────────────────────────────

grant select, insert, update, delete on public.work_collections to authenticated;
grant select, insert, update, delete on public.work_collection_members to authenticated;
grant select, insert, update, delete on public.work_collection_projects to authenticated;
grant select, insert, update, delete on public.work_collection_items to authenticated;
grant execute on function public.can_access_work_collection(uuid, boolean) to authenticated;

-- ─────────────────────────────────────────────────────
-- 7) RLS
-- ─────────────────────────────────────────────────────

alter table public.work_collections enable row level security;
alter table public.work_collection_members enable row level security;
alter table public.work_collection_projects enable row level security;
alter table public.work_collection_items enable row level security;

-- work_collections (parent)
drop policy if exists work_collections_select on public.work_collections;
create policy work_collections_select on public.work_collections
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and (created_by = auth.uid()
              or public.has_permission('collections.manage')
              or public.can_access_work_collection(id, false)));

drop policy if exists work_collections_insert on public.work_collections;
create policy work_collections_insert on public.work_collections
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and public.has_permission('collections.write')
              and created_by = auth.uid());

drop policy if exists work_collections_update on public.work_collections;
create policy work_collections_update on public.work_collections
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(id, true))
  with check (tenant_id = public.current_tenant_id());

drop policy if exists work_collections_delete on public.work_collections;
create policy work_collections_delete on public.work_collections
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and (public.has_permission('collections.manage')
              or created_by = auth.uid()));

-- work_collection_members
drop policy if exists work_collection_members_select on public.work_collection_members;
create policy work_collection_members_select on public.work_collection_members
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, false));

drop policy if exists work_collection_members_insert on public.work_collection_members;
create policy work_collection_members_insert on public.work_collection_members
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_members_update on public.work_collection_members;
create policy work_collection_members_update on public.work_collection_members
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true))
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_members_delete on public.work_collection_members;
create policy work_collection_members_delete on public.work_collection_members
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true));

-- work_collection_projects
drop policy if exists work_collection_projects_select on public.work_collection_projects;
create policy work_collection_projects_select on public.work_collection_projects
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, false));

drop policy if exists work_collection_projects_insert on public.work_collection_projects;
create policy work_collection_projects_insert on public.work_collection_projects
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_projects_update on public.work_collection_projects;
create policy work_collection_projects_update on public.work_collection_projects
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true))
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_projects_delete on public.work_collection_projects;
create policy work_collection_projects_delete on public.work_collection_projects
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true));

-- work_collection_items
drop policy if exists work_collection_items_select on public.work_collection_items;
create policy work_collection_items_select on public.work_collection_items
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, false));

drop policy if exists work_collection_items_insert on public.work_collection_items;
create policy work_collection_items_insert on public.work_collection_items
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_items_update on public.work_collection_items;
create policy work_collection_items_update on public.work_collection_items
  for update to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true))
  with check (tenant_id = public.current_tenant_id()
              and public.can_access_work_collection(collection_id, true));

drop policy if exists work_collection_items_delete on public.work_collection_items;
create policy work_collection_items_delete on public.work_collection_items
  for delete to authenticated
  using (tenant_id = public.current_tenant_id()
         and public.can_access_work_collection(collection_id, true));

-- ─────────────────────────────────────────────────────
-- 8) Link-Typ work_collection in note_links und tenant_tasks
-- ─────────────────────────────────────────────────────

alter table notes.note_links
  drop constraint if exists note_links_entity_type_check;

alter table notes.note_links
  add constraint note_links_entity_type_check
  check (entity_type = any (array[
    'invoice'::text, 'offer'::text, 'order'::text, 'project'::text,
    'employee'::text, 'vendor'::text, 'customer'::text, 'legal_entity'::text,
    'site'::text, 'mail_message'::text, 'site_log'::text, 'task'::text,
    'work_collection'::text
  ]));

alter table public.tenant_tasks
  drop constraint if exists tenant_tasks_linked_entity_type_check;

alter table public.tenant_tasks
  add constraint tenant_tasks_linked_entity_type_check
  check (
    linked_entity_type is null
    or linked_entity_type = any (array[
      'general'::text, 'reminder'::text, 'operations'::text, 'it'::text,
      'compliance'::text, 'project'::text, 'work_collection'::text,
      'finance_customer'::text, 'finance_offer'::text, 'finance_order'::text,
      'finance_invoice'::text, 'finance_vendor'::text, 'hr_employee'::text,
      'mail_message'::text
    ])
  );

commit;
