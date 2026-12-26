-- SDPLC: Plus-/Lizenz-RPCs — db-lint (Shadowing/unbenutzte Variablen)
-- Ursache: DECLARE i neben FOR i (20260223120002); ungenutztes v_seat_count (20260223120003).

begin;

create or replace function public.plus_random_base32(p_len int default 6)
returns text
language plpgsql
as $$
declare
  charset text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  result text := '';
begin
  for i in 1..p_len loop
    result := result || substr(charset, 1 + floor(random() * length(charset))::int, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.plus_checksum(p_input text)
returns text
language plpgsql
immutable
as $$
declare
  charset text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  csum int := 0;
  c1 int;
  c2 int;
begin
  for i in 1..length(p_input) loop
    csum := csum + ascii(substr(p_input, i, 1));
  end loop;
  c1 := (abs(csum) % 32) + 1;
  c2 := (abs(csum * 7) % 32) + 1;
  return substr(charset, c1, 1) || substr(charset, c2, 1);
end;
$$;

create or replace function public.plus_issue_license_keys(p_addon_id text, p_count int)
returns table(license_key_plain text, key_masked text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_addon_code text;
  v_tenant_hash text;
  v_rand text;
  v_chk text;
  v_plain text;
  v_hash text;
  v_masked text;
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'No tenant context';
  end if;
  if not public.has_plus_admin() then
    raise exception 'Plus admin required';
  end if;
  if not exists (select 1 from public.plus_addons where addon_id = p_addon_id) then
    raise exception 'Unknown addon: %', p_addon_id;
  end if;
  if p_count < 1 or p_count > 100 then
    raise exception 'Count must be 1-100';
  end if;

  v_addon_code := public.plus_addon_code(p_addon_id);
  v_tenant_hash := public.plus_tenant_hash(v_tenant_id);

  for i in 1..p_count loop
    v_rand := public.plus_random_base32(6);
    v_plain := 'EERP-' || v_addon_code || '-' || v_tenant_hash || '-' || v_rand;
    v_chk := public.plus_checksum(v_plain);
    v_plain := v_plain || '-' || v_chk;
    v_hash := encode(sha256(v_plain::bytea), 'hex');
    v_masked := 'EERP-****-' || v_tenant_hash || '-****-' || v_chk;

    insert into public.plus_license_keys (tenant_id, addon_id, key_hash, key_masked, status)
    values (v_tenant_id, p_addon_id, v_hash, v_masked, 'available')
    on conflict (tenant_id, addon_id, key_hash) do nothing;

    license_key_plain := v_plain;
    key_masked := v_masked;
    return next;
  end loop;
end;
$$;

grant execute on function public.plus_issue_license_keys(text, int) to authenticated;

create or replace function public.plus_activate_license_key(
  p_addon_id text,
  p_license_key_plain text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_user_id uuid;
  v_user_email text;
  v_key_hash text;
  v_ent record;
  v_has_seat boolean;
  v_key record;
  v_addon record;
begin
  v_tenant_id := public.current_tenant_id();
  v_user_id := auth.uid();
  if v_tenant_id is null or v_user_id is null then
    return jsonb_build_object('status', 'blocked_wrong_tenant');
  end if;

  if p_license_key_plain is null or length(trim(p_license_key_plain)) < 20 then
    return jsonb_build_object('status', 'blocked_wrong_tenant');
  end if;

  v_key_hash := encode(sha256(trim(p_license_key_plain)::bytea), 'hex');

  select * into v_key
  from public.plus_license_keys
  where key_hash = v_key_hash and addon_id = p_addon_id and tenant_id = v_tenant_id
  limit 1;

  if v_key is null then
    return jsonb_build_object('status', 'blocked_wrong_tenant');
  end if;

  if v_key.tenant_id != v_tenant_id then
    return jsonb_build_object('status', 'blocked_wrong_tenant');
  end if;

  if v_key.status = 'revoked' then
    return jsonb_build_object('status', 'blocked_suspended');
  end if;

  select email into v_user_email from public.profiles where id = v_user_id;
  if v_user_email is null then
    select email into v_user_email from auth.users where id = v_user_id;
  end if;
  v_user_email := lower(trim(coalesce(v_user_email, '')));

  select * into v_ent
  from public.plus_entitlements
  where tenant_id = v_tenant_id and addon_id = p_addon_id;

  if v_ent is null then
    return jsonb_build_object('status', 'blocked_suspended');
  end if;

  if v_ent.status in ('grace_suspended', 'expired', 'cancelled') then
    return jsonb_build_object('status', 'blocked_suspended');
  end if;

  select * into v_addon from public.plus_addons where addon_id = p_addon_id;
  if v_addon.pricing_model = 'annual_license_tenant' then
    v_has_seat := true;
  else
    select exists (
      select 1 from public.plus_seat_assignments
      where tenant_id = v_tenant_id and addon_id = p_addon_id and user_id = v_user_id
    ) into v_has_seat;
    if not v_has_seat then
      return jsonb_build_object('status', 'blocked_no_seat');
    end if;
  end if;

  if v_key.bound_user_email is not null then
    if lower(v_key.bound_user_email) != v_user_email then
      return jsonb_build_object('status', 'blocked_wrong_email');
    end if;
    return jsonb_build_object('status', 'already_activated');
  end if;

  update public.plus_license_keys
  set bound_user_email = v_user_email, status = 'bound', updated_at = now()
  where id = v_key.id;

  return jsonb_build_object('status', 'activated');
end;
$$;

grant execute on function public.plus_activate_license_key(text, text) to authenticated;

commit;
