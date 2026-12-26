-- File: 20260908140000_internal_chat.sql
-- Interner Chat: Schema, Rechte chat.use, Holding-RPCs.
-- Idempotent.

begin;

create schema if not exists chat;

create table if not exists chat.rooms (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dm', 'group')),
  title text,
  home_tenant_id uuid not null references public.tenants(id),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  check ((kind = 'dm' and title is null) or (kind = 'group' and length(trim(title)) > 0))
);

create table if not exists chat.room_tenants (
  room_id uuid not null references chat.rooms(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id),
  primary key (room_id, tenant_id)
);

create table if not exists chat.room_members (
  room_id uuid not null references chat.rooms(id) on delete cascade,
  user_id uuid not null,
  last_read_at timestamptz not null default now(),
  added_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists chat.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references chat.rooms(id) on delete cascade,
  author_id uuid not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists chat.dm_pairs (
  user_lo uuid not null,
  user_hi uuid not null,
  room_id uuid not null unique references chat.rooms(id) on delete cascade,
  primary key (user_lo, user_hi),
  check (user_lo < user_hi)
);

alter table chat.rooms enable row level security;
alter table chat.room_tenants enable row level security;
alter table chat.room_members enable row level security;
alter table chat.messages enable row level security;
alter table chat.dm_pairs enable row level security;

revoke all on all tables in schema chat from public, anon, authenticated;

insert into public.permissions (key, description)
values ('chat.use', 'Interner Chat')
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
    ('it_admin', 'chat.use'),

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
    ('employee', 'files.read'), ('employee', 'files.write'), ('employee', 'files.share'),
    ('employee', 'chat.use');
$$;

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
    where p.key ~ '^(crm|projects|finance|inventory|hr|mail|settings|roles|users|audit|documents|ai|plus|templates|notifications|collections|chat)\.'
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

create or replace function public.chat_user_has_use(p_user uuid, p_tenant uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_perm_id uuid;
begin
  if p_user is null or p_tenant is null then
    return false;
  end if;

  select p.id into v_perm_id
  from public.permissions p
  where p.key = 'chat.use';

  if v_perm_id is null then
    return false;
  end if;

  if exists (
    select 1
    from public.user_permission_overrides upo
    where upo.user_id = p_user
      and upo.tenant_id = p_tenant
      and upo.permission_id = v_perm_id
      and upo.is_granted = false
      and (upo.valid_until is null or upo.valid_until > now())
  ) then
    return false;
  end if;

  if exists (
    select 1
    from public.user_permission_overrides upo
    where upo.user_id = p_user
      and upo.tenant_id = p_tenant
      and upo.permission_id = v_perm_id
      and upo.is_granted = true
      and (upo.valid_until is null or upo.valid_until > now())
  ) then
    return true;
  end if;

  return exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.role_permissions rp on rp.role_id = r.id
    where ur.user_id = p_user
      and ur.tenant_id = p_tenant
      and r.tenant_id = p_tenant
      and rp.permission_id = v_perm_id
  );
end;
$$;

revoke all on function public.chat_user_has_use(uuid, uuid) from public, anon, authenticated;

create or replace function public.chat_actor_has_use_any()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select exists (
      select 1
      from public.user_roles ur
      where ur.user_id = auth.uid()
        and public.chat_user_has_use(auth.uid(), ur.tenant_id)
    )
  ), false);
$$;

revoke all on function public.chat_actor_has_use_any() from public, anon, authenticated;

create or replace function public.chat_tenants_with_use(p_user uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select ur.tenant_id
  from public.user_roles ur
  where ur.user_id = p_user
    and public.chat_user_has_use(p_user, ur.tenant_id);
$$;

revoke all on function public.chat_tenants_with_use(uuid) from public, anon, authenticated;

create or replace function public.chat_holding_ok(p_room_id uuid, p_extra_user_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public, chat
as $$
  select not exists (
    select 1
    from chat.room_tenants rt
    where rt.room_id = p_room_id
      and not (
        select bool_and(public.chat_user_has_use(m.user_id, rt.tenant_id))
        from (
          select rm.user_id
          from chat.room_members rm
          where rm.room_id = p_room_id
          union
          select p_extra_user_id
          where p_extra_user_id is not null
            and not exists (
              select 1
              from chat.room_members rm2
              where rm2.room_id = p_room_id
                and rm2.user_id = p_extra_user_id
            )
        ) m
      )
  );
$$;

revoke all on function public.chat_holding_ok(uuid, uuid) from public, anon, authenticated;

create or replace function public.chat_expand_room_tenants(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public, chat
as $$
begin
  insert into chat.room_tenants (room_id, tenant_id)
  select p_room_id, cand.tenant_id
  from (
    select ur.tenant_id
    from public.user_roles ur
    join chat.room_members rm
      on rm.user_id = ur.user_id
     and rm.room_id = p_room_id
    where public.chat_user_has_use(ur.user_id, ur.tenant_id)
    group by ur.tenant_id
    having count(distinct rm.user_id) = (
      select count(*) from chat.room_members rm2 where rm2.room_id = p_room_id
    )
  ) cand
  where not exists (
    select 1
    from chat.room_tenants rt
    where rt.room_id = p_room_id
      and rt.tenant_id = cand.tenant_id
  );
end;
$$;

revoke all on function public.chat_expand_room_tenants(uuid) from public, anon, authenticated;

create or replace function public.chat_first_shared_use_tenant(p_user_a uuid, p_user_b uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select ur_a.tenant_id
  from public.user_roles ur_a
  join public.user_roles ur_b
    on ur_b.tenant_id = ur_a.tenant_id
   and ur_b.user_id = p_user_b
  where ur_a.user_id = p_user_a
    and public.chat_user_has_use(p_user_a, ur_a.tenant_id)
    and public.chat_user_has_use(p_user_b, ur_b.tenant_id)
  order by ur_a.tenant_id
  limit 1;
$$;

revoke all on function public.chat_first_shared_use_tenant(uuid, uuid) from public, anon, authenticated;

create or replace function public.chat_is_candidate(p_user_id uuid, p_room_id uuid default null)
returns boolean
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_user_id is null or p_user_id = v_uid then
    return false;
  end if;

  if not exists (
    select 1
    from public.user_roles ur_a
    join public.user_roles ur_b
      on ur_b.tenant_id = ur_a.tenant_id
     and ur_b.user_id = p_user_id
    where ur_a.user_id = v_uid
      and public.chat_user_has_use(v_uid, ur_a.tenant_id)
      and public.chat_user_has_use(p_user_id, ur_b.tenant_id)
  ) then
    return false;
  end if;

  if p_room_id is null then
    return true;
  end if;

  if exists (
    select 1 from chat.rooms r
    where r.id = p_room_id and r.kind = 'dm'
  ) then
    return false;
  end if;

  if exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = p_user_id
  ) then
    return false;
  end if;

  return public.chat_holding_ok(p_room_id, p_user_id);
end;
$$;

revoke all on function public.chat_is_candidate(uuid, uuid) from public, anon, authenticated;

create or replace function public.chat_list_candidates(p_room_id uuid default null)
returns table (user_id uuid, display_name text)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
begin
  if auth.uid() is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  return query
  select
    p.id,
    coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, ''))
  from public.profiles p
  where public.chat_is_candidate(p.id, p_room_id)
  order by 2, p.id;
end;
$$;

create or replace function public.chat_list_rooms()
returns table (
  room_id uuid,
  kind text,
  title text,
  peer_name text,
  last_message_at timestamptz,
  last_author_id uuid,
  last_read_at timestamptz,
  unread boolean
)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  return query
  select
    r.id,
    r.kind,
    r.title,
    case
      when r.kind = 'dm' then (
        select coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, ''))
        from chat.room_members om
        join public.profiles p on p.id = om.user_id
        where om.room_id = r.id
          and om.user_id <> v_uid
        limit 1
      )
      else null
    end,
    lm.created_at,
    lm.author_id,
    rm.last_read_at,
    coalesce(
      lm.author_id is not null
      and lm.author_id <> v_uid
      and lm.created_at > rm.last_read_at,
      false
    )
  from chat.room_members rm
  join chat.rooms r on r.id = rm.room_id
  left join lateral (
    select m.author_id, m.created_at
    from chat.messages m
    where m.room_id = r.id
    order by m.created_at desc
    limit 1
  ) lm on true
  where rm.user_id = v_uid
  order by coalesce(lm.created_at, r.created_at) desc, r.id;
end;
$$;

create or replace function public.chat_unread_count()
returns integer
language sql
stable
security definer
set search_path = public, chat
as $$
  select count(*)::integer
  from public.chat_list_rooms() rooms
  where rooms.unread;
$$;

create or replace function public.chat_list_messages(
  p_room_id uuid,
  p_after timestamptz default null
)
returns table (
  id uuid,
  author_id uuid,
  author_name text,
  body text,
  created_at timestamptz,
  seen boolean
)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    return;
  end if;

  return query
  select
    m.id,
    m.author_id,
    coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, '')),
    m.body,
    m.created_at,
    not exists (
      select 1
      from chat.room_members om
      where om.room_id = m.room_id
        and om.user_id <> m.author_id
        and om.last_read_at < m.created_at
    )
  from chat.messages m
  left join public.profiles p on p.id = m.author_id
  where m.room_id = p_room_id
    and (p_after is null or m.created_at > p_after)
  order by m.created_at asc, m.id asc;
end;
$$;

create or replace function public.chat_list_member_ids(p_room_id uuid)
returns table (user_id uuid, display_name text)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    return;
  end if;

  return query
  select
    rm.user_id,
    coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, ''))
  from chat.room_members rm
  left join public.profiles p on p.id = rm.user_id
  where rm.room_id = p_room_id
  order by rm.user_id;
end;
$$;

create or replace function public.chat_room_home_tenant(p_room_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_home uuid;
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return null;
  end if;

  select r.home_tenant_id into v_home
  from chat.rooms r
  join chat.room_members rm
    on rm.room_id = r.id
   and rm.user_id = v_uid
  where r.id = p_room_id;

  return v_home;
end;
$$;

revoke all on function public.chat_room_home_tenant(uuid) from public, anon, authenticated;

create or replace function public.chat_ensure_dm(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_lo uuid;
  v_hi uuid;
  v_room_id uuid;
  v_home uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if p_other_user_id is null or p_other_user_id = v_uid then
    raise exception 'self_dm';
  end if;
  if not public.chat_is_candidate(p_other_user_id, null) then
    raise exception 'candidate_forbidden';
  end if;

  if v_uid < p_other_user_id then
    v_lo := v_uid;
    v_hi := p_other_user_id;
  else
    v_lo := p_other_user_id;
    v_hi := v_uid;
  end if;

  select dp.room_id into v_room_id
  from chat.dm_pairs dp
  where dp.user_lo = v_lo and dp.user_hi = v_hi;

  if v_room_id is not null then
    return v_room_id;
  end if;

  v_home := public.current_tenant_id();
  if v_home is null or not public.chat_user_has_use(v_uid, v_home)
     or not public.chat_user_has_use(p_other_user_id, v_home) then
    v_home := public.chat_first_shared_use_tenant(v_uid, p_other_user_id);
  end if;

  if v_home is null then
    raise exception 'candidate_forbidden';
  end if;

  insert into chat.rooms (kind, title, home_tenant_id, created_by)
  values ('dm', null, v_home, v_uid)
  returning id into v_room_id;

  insert into chat.room_tenants (room_id, tenant_id)
  values (v_room_id, v_home);

  insert into chat.room_members (room_id, user_id)
  values (v_room_id, v_uid), (v_room_id, p_other_user_id);

  insert into chat.dm_pairs (user_lo, user_hi, room_id)
  values (v_lo, v_hi, v_room_id);

  perform public.chat_expand_room_tenants(v_room_id);

  return v_room_id;
end;
$$;

create or replace function public.chat_create_group(p_title text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_title text;
  v_room_id uuid;
  v_home uuid;
  v_member uuid;
  v_members uuid[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;

  v_title := btrim(coalesce(p_title, ''));
  if v_title = '' then
    raise exception 'title_required';
  end if;

  select coalesce(array_agg(distinct m), '{}'::uuid[])
  into v_members
  from (
    select v_uid as m
    union
    select unnest(coalesce(p_member_ids, '{}'::uuid[]))
  ) s;

  foreach v_member in array v_members loop
    if not public.chat_is_candidate(v_member, null) and v_member <> v_uid then
      raise exception 'candidate_forbidden';
    end if;
  end loop;

  v_home := public.current_tenant_id();
  if v_home is null
     or not (
       select bool_and(public.chat_user_has_use(m, v_home))
       from unnest(v_members) m
     ) then
    select ur.tenant_id
    into v_home
    from public.user_roles ur
    where ur.tenant_id in (
      select ur2.tenant_id
      from public.user_roles ur2
      where ur2.user_id = any(v_members)
      group by ur2.tenant_id
      having count(distinct ur2.user_id) = cardinality(v_members)
    )
    and (
      select bool_and(public.chat_user_has_use(m, ur.tenant_id))
      from unnest(v_members) m
    )
    order by ur.tenant_id
    limit 1;
  end if;

  if v_home is null then
    raise exception 'candidate_forbidden';
  end if;

  insert into chat.rooms (kind, title, home_tenant_id, created_by)
  values ('group', v_title, v_home, v_uid)
  returning id into v_room_id;

  insert into chat.room_tenants (room_id, tenant_id)
  values (v_room_id, v_home);

  foreach v_member in array v_members loop
    insert into chat.room_members (room_id, user_id)
    values (v_room_id, v_member)
    on conflict do nothing;
  end loop;

  if not public.chat_holding_ok(v_room_id, null) then
    raise exception 'holding_violation';
  end if;

  perform public.chat_expand_room_tenants(v_room_id);

  return v_room_id;
end;
$$;

create or replace function public.chat_add_member(p_room_id uuid, p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (select 1 from chat.rooms r where r.id = p_room_id) then
    raise exception 'room_not_found';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;
  if exists (
    select 1 from chat.rooms r
    where r.id = p_room_id and r.kind = 'dm'
  ) then
    raise exception 'dm_locked';
  end if;
  if not public.chat_is_candidate(p_user_id, p_room_id) then
    raise exception 'candidate_forbidden';
  end if;
  if not public.chat_holding_ok(p_room_id, p_user_id) then
    raise exception 'holding_violation';
  end if;

  insert into chat.room_members (room_id, user_id)
  values (p_room_id, p_user_id)
  on conflict do nothing;

  perform public.chat_expand_room_tenants(p_room_id);

  return p_room_id;
end;
$$;

create or replace function public.chat_remove_member(p_room_id uuid, p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (select 1 from chat.rooms r where r.id = p_room_id) then
    raise exception 'room_not_found';
  end if;
  if exists (
    select 1 from chat.rooms r
    where r.id = p_room_id and r.kind = 'dm'
  ) then
    raise exception 'dm_locked';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = p_user_id
  ) then
    raise exception 'not_member';
  end if;

  select count(*) into v_count
  from chat.room_members rm
  where rm.room_id = p_room_id;

  if v_count <= 1 then
    raise exception 'last_member';
  end if;

  delete from chat.room_members rm
  where rm.room_id = p_room_id and rm.user_id = p_user_id;

  return p_room_id;
end;
$$;

create or replace function public.chat_send_message(p_room_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_body text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (select 1 from chat.rooms r where r.id = p_room_id) then
    raise exception 'room_not_found';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;

  v_body := btrim(coalesce(p_body, ''));
  if v_body = '' then
    raise exception 'empty';
  end if;
  if char_length(v_body) > 4000 then
    raise exception 'too_long';
  end if;

  insert into chat.messages (room_id, author_id, body)
  values (p_room_id, v_uid, v_body)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.chat_mark_read(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (select 1 from chat.rooms r where r.id = p_room_id) then
    raise exception 'room_not_found';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;

  update chat.room_members rm
  set last_read_at = now()
  where rm.room_id = p_room_id
    and rm.user_id = v_uid;

  return p_room_id;
end;
$$;

grant execute on function public.chat_list_candidates(uuid) to authenticated;
grant execute on function public.chat_list_rooms() to authenticated;
grant execute on function public.chat_unread_count() to authenticated;
grant execute on function public.chat_list_messages(uuid, timestamptz) to authenticated;
grant execute on function public.chat_ensure_dm(uuid) to authenticated;
grant execute on function public.chat_create_group(text, uuid[]) to authenticated;
grant execute on function public.chat_add_member(uuid, uuid) to authenticated;
grant execute on function public.chat_remove_member(uuid, uuid) to authenticated;
grant execute on function public.chat_send_message(uuid, text) to authenticated;
grant execute on function public.chat_mark_read(uuid) to authenticated;
grant execute on function public.chat_list_member_ids(uuid) to authenticated;
grant execute on function public.chat_room_home_tenant(uuid) to authenticated;

commit;
