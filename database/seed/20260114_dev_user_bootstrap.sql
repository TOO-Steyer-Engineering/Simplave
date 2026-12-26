-- ============================================================
-- DEV Bootstrap: Profile + Tenant + Admin Role assignment
-- Idempotent
-- ============================================================

do $$
declare
  v_email text := 'erika.musterfrau@example.com';
  v_user_id uuid;
  v_tenant_id uuid;
  v_role_id uuid;
  v_profiles_has_tenant boolean;
begin
  -- Auth user id holen
  select u.id
    into v_user_id
  from auth.users u
  where lower(u.email) = lower(v_email)
  limit 1;

  if v_user_id is null then
    raise exception 'Auth user with email % not found in auth.users', v_email;
  end if;

  -- Tenant auswählen (erstes Tenant-Record)
  select t.id
    into v_tenant_id
  from public.tenants t
  order by t.created_at asc
  limit 1;

  if v_tenant_id is null then
    raise exception 'No tenant found in public.tenants';
  end if;

  -- Prüfen ob profiles.tenant_id existiert
  select exists (
    select 1
    from information_schema.columns c
    where c.table_schema='public'
      and c.table_name='profiles'
      and c.column_name='tenant_id'
  ) into v_profiles_has_tenant;

  -- Profile upsert (id = auth.users.id)
  if v_profiles_has_tenant then
    execute $sql$
      insert into public.profiles (id, email, tenant_id)
      values ($1, $2, $3)
      on conflict (id) do update
        set email = excluded.email,
            tenant_id = excluded.tenant_id
    $sql$ using v_user_id, v_email, v_tenant_id;
  else
    execute $sql$
      insert into public.profiles (id, email)
      values ($1, $2)
      on conflict (id) do update
        set email = excluded.email
    $sql$ using v_user_id, v_email;
  end if;

  -- Admin-Rolle im Tenant sicherstellen
  select r.id
    into v_role_id
  from public.roles r
  where r.tenant_id = v_tenant_id
    and r.name = 'admin'
  limit 1;

  if v_role_id is null then
    insert into public.roles (tenant_id, name, is_system)
    values (v_tenant_id, 'admin', false)
    returning id into v_role_id;
  end if;

  -- UserRole zuweisen (idempotent)
  insert into public.user_roles (tenant_id, user_id, role_id)
  select v_tenant_id, v_user_id, v_role_id
  where not exists (
    select 1
    from public.user_roles ur
    where ur.tenant_id = v_tenant_id
      and ur.user_id = v_user_id
      and ur.role_id = v_role_id
  );
end $$;
