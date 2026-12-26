-- Standard-Nummernkreise für alle ID-Typen (Kunden C-, Lieferanten V-, Kontakte K-, Belege, MA, Projekte)
-- Idempotent: überschreibt keine bestehenden Mandanten-Konfigurationen.

begin;

create or replace function core.seed_default_number_sequences_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = core, finance, public
as $$
declare
  v_year int := extract(year from now())::int;
  v_year_start timestamptz := make_timestamptz(v_year, 1, 1, 0, 0, 0, 'UTC');
begin
  if p_tenant is null then
    return;
  end if;

  -- Parteien & Kontakte (Reset: never)
  insert into core.number_sequences (
    tenant_id, site_id, type, name, description,
    format_prefix, format_infix, padding, reset_policy, next_value, year, is_active
  )
  select
    p_tenant,
    null,
    v.type,
    v.name,
    v.description,
    v.prefix,
    v.infix,
    v.padding,
    'never',
    case v.type
      when 'customer' then coalesce((select count(*) + 1 from finance.customers c where c.tenant_id = p_tenant), 1)
      when 'vendor' then coalesce((select count(*) + 1 from finance.vendors vd where vd.tenant_id = p_tenant), 1)
      when 'contact' then coalesce((
        select count(*) + 1 from (
          select cc.id from finance.customer_contacts cc where cc.tenant_id = p_tenant
          union all
          select vc.id from finance.vendor_contacts vc where vc.tenant_id = p_tenant
          union all
          select fc.id from finance.free_contacts fc where fc.tenant_id = p_tenant
        ) u
      ), 1)
      else 1
    end,
    null,
    true
  from (values
    ('customer', 'Kunden', 'Automatische Kundennummern (C-00001, …)', 'C-', '', 5),
    ('vendor', 'Lieferanten', 'Automatische Lieferantennummern (V-00001, …)', 'V-', '', 5),
    ('contact', 'Kontakte', 'Automatische Kontaktnummern (K-00001, …)', 'K-', '', 5)
  ) as v(type, name, description, prefix, infix, padding)
  where not exists (
    select 1 from core.number_sequences ns
    where ns.tenant_id = p_tenant
      and ns.type = v.type
      and ns.site_id is null
      and ns.reset_policy = 'never'
  );

  -- Finanzbelege (Reset: yearly, Jahr = aktuelles Kalenderjahr)
  insert into core.number_sequences (
    tenant_id, site_id, type, name, description,
    format_prefix, format_infix, padding, reset_policy, next_value, year, is_active
  )
  select
    p_tenant,
    null,
    v.type,
    v.name,
    v.description,
    v.prefix,
    v.infix,
    v.padding,
    'yearly',
    case v.type
      when 'offer' then coalesce((
        select count(*) + 1 from finance.offers o
        where o.tenant_id = p_tenant and o.created_at >= v_year_start
      ), 1)
      when 'order' then coalesce((
        select count(*) + 1 from finance.orders o
        where o.tenant_id = p_tenant and o.created_at >= v_year_start
      ), 1)
      when 'invoice' then coalesce((
        select count(*) + 1 from finance.invoices i
        where i.tenant_id = p_tenant and i.created_at >= v_year_start
      ), 1)
      when 'dunning' then coalesce((
        select count(*) + 1 from finance.dunning_notices d
        where d.tenant_id = p_tenant and d.created_at >= v_year_start
      ), 1)
      when 'credit_note' then coalesce((
        select count(*) + 1 from finance.credit_notes c
        where c.tenant_id = p_tenant and c.created_at >= v_year_start
      ), 1)
      when 'delivery_note' then coalesce((
        select count(*) + 1 from finance.delivery_notes d
        where d.tenant_id = p_tenant and d.created_at >= v_year_start
      ), 1)
      when 'proforma_invoice' then coalesce((
        select count(*) + 1 from finance.proforma_invoices p
        where p.tenant_id = p_tenant and p.created_at >= v_year_start
      ), 1)
      when 'receipt' then coalesce((
        select count(*) + 1 from finance.receipts r
        where r.tenant_id = p_tenant and r.created_at >= v_year_start
      ), 1)
      when 'expense_receipt' then coalesce((
        select count(*) + 1 from finance.expense_receipts e
        where e.tenant_id = p_tenant and e.created_at >= v_year_start
      ), 1)
      when 'payment_confirmation' then coalesce((
        select count(*) + 1 from finance.payment_confirmations p
        where p.tenant_id = p_tenant and p.created_at >= v_year_start
      ), 1)
      else 1
    end,
    v_year,
    true
  from (values
    ('offer', 'Angebote', 'Angebotsnummern (ANG-2026-00001, …)', 'ANG-', '{YYYY}-', 5),
    ('order', 'Aufträge', 'Auftragsnummern (AUF-2026-00001, …)', 'AUF-', '{YYYY}-', 5),
    ('invoice', 'Rechnungen', 'Rechnungsnummern (INV-2026-000001, …)', 'INV-', '{YYYY}-', 6),
    ('dunning', 'Mahnungen', 'Mahnungsnummern (MAH-2026-00001, …)', 'MAH-', '{YYYY}-', 5),
    ('credit_note', 'Gutschriften', 'Gutschriftnummern (GS-2026-00001, …)', 'GS-', '{YYYY}-', 5),
    ('delivery_note', 'Lieferscheine', 'Lieferscheinnummern (LS-2026-00001, …)', 'LS-', '{YYYY}-', 5),
    ('proforma_invoice', 'Proforma-Rechnungen', 'Proforma-Nummern (PRO-2026-00001, …)', 'PRO-', '{YYYY}-', 5),
    ('receipt', 'Quittungen', 'Quittungsnummern (QU-2026-00001, …)', 'QU-', '{YYYY}-', 5),
    ('expense_receipt', 'Ausgabenbelege', 'Ausgabenbelegnummern (SP-2026-00001, …)', 'SP-', '{YYYY}-', 5),
    ('payment_confirmation', 'Zahlungsbestätigungen', 'Zahlungsbestätigungsnummern (ZB-2026-00001, …)', 'ZB-', '{YYYY}-', 5)
  ) as v(type, name, description, prefix, infix, padding)
  where not exists (
    select 1 from core.number_sequences ns
    where ns.tenant_id = p_tenant
      and ns.type = v.type
      and ns.site_id is null
      and ns.reset_policy = 'yearly'
      and ns.year = v_year
  );

  -- HR & Projekte (Reset: never)
  insert into core.number_sequences (
    tenant_id, site_id, type, name, description,
    format_prefix, format_infix, padding, reset_policy, next_value, year, is_active
  )
  select
    p_tenant,
    null,
    v.type,
    v.name,
    v.description,
    v.prefix,
    v.infix,
    v.padding,
    'never',
    case v.type
      when 'employee' then coalesce((
        select count(*) + 1 from public.hr_core_employees e where e.tenant_id = p_tenant
      ), 1)
      when 'project' then coalesce((
        select count(*) + 1 from public.projects p where p.tenant_id = p_tenant
      ), 1)
      else 1
    end,
    null,
    true
  from (values
    ('employee', 'Mitarbeiter', 'Personalnummern (00001, …)', '', '', 5),
    ('project', 'Projekte', 'Projekt-Codes (PRJ-001, …)', 'PRJ-', '', 3)
  ) as v(type, name, description, prefix, infix, padding)
  where not exists (
    select 1 from core.number_sequences ns
    where ns.tenant_id = p_tenant
      and ns.type = v.type
      and ns.site_id is null
      and ns.reset_policy = 'never'
  );
end;
$$;

revoke all on function core.seed_default_number_sequences_for_tenant(uuid) from public;
grant execute on function core.seed_default_number_sequences_for_tenant(uuid) to authenticated;

-- Bestehende Mandanten
do $$
declare
  r record;
begin
  for r in select id from public.tenants loop
    perform core.seed_default_number_sequences_for_tenant(r.id);
  end loop;
end;
$$;

-- Neue Mandanten via bootstrap_with_license
create or replace function public.bootstrap_with_license(
  p_license_key text,
  p_company_name text,
  p_display_name text
)
returns json
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_license_id uuid;

  v_admin_role_id uuid;
  v_hr_role_id uuid;

  v_email text := nullif(current_setting('request.jwt.claim.email', true), '');

  v_quota integer;
  v_existing integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select coalesce(tenant_quota, 3) into v_quota
  from public.installation_settings
  where singleton = true
  limit 1;
  if v_quota is null then
    v_quota := 3;
  end if;

  select count(*) into v_existing from public.tenants;

  if v_existing >= v_quota then
    raise exception 'Tenant quota reached: % of % firms in use', v_existing, v_quota
      using errcode = 'P0001';
  end if;

  select id into v_license_id
  from public.license_keys
  where license_key = p_license_key
    and is_used = false
  limit 1;

  if v_license_id is null then
    raise exception 'Invalid or already used license key';
  end if;

  insert into public.tenants (name)
  values (p_company_name)
  returning id into v_tenant_id;

  perform core.seed_default_number_sequences_for_tenant(v_tenant_id);

  insert into public.profiles (id, tenant_id, display_name, email)
  values (v_user_id, v_tenant_id, p_display_name, v_email)
  on conflict (id) do update set
    tenant_id = excluded.tenant_id,
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    email = coalesce(excluded.email, public.profiles.email),
    updated_at = now();

  select id into v_admin_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'admin'
  limit 1;

  if v_admin_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'admin')
    returning id into v_admin_role_id;
  end if;

  select id into v_hr_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'hr'
  limit 1;

  if v_hr_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'hr')
    returning id into v_hr_role_id;
  end if;

  insert into public.user_roles (tenant_id, user_id, role_id)
  select v_tenant_id, v_user_id, v_admin_role_id
  where not exists (
    select 1 from public.user_roles
    where tenant_id = v_tenant_id
      and user_id = v_user_id
      and role_id = v_admin_role_id
  );

  update public.license_keys
  set is_used = true,
      used_at = now(),
      used_by = v_user_id,
      used_tenant_id = v_tenant_id
  where id = v_license_id;

  return json_build_object(
    'tenant_id', v_tenant_id,
    'profile_id', v_user_id,
    'tenant_quota', v_quota,
    'tenants_in_use', v_existing + 1
  );
end;
$$;

grant execute on function public.bootstrap_with_license(text, text, text) to anon, authenticated;

-- Zusätzliche Mandanten
create or replace function public.create_additional_tenant(
  p_company_name text,
  p_company_email text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant_id uuid;
  v_admin_role_id uuid;
  v_hr_role_id uuid;
  v_is_admin boolean;
  v_quota integer;
  v_existing integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_uid
      and lower(r.name) in ('admin', 'it/admin')
  ) into v_is_admin;
  if not v_is_admin then
    raise exception 'Only existing admins may add another company';
  end if;

  select coalesce(tenant_quota, 3) into v_quota
  from public.installation_settings
  where singleton = true
  limit 1;
  if v_quota is null then v_quota := 3; end if;

  select count(*) into v_existing from public.tenants;
  if v_existing >= v_quota then
    raise exception 'Tenant quota reached: % of % firms in use', v_existing, v_quota
      using errcode = 'P0001';
  end if;

  insert into public.tenants (name)
  values (trim(p_company_name))
  returning id into v_tenant_id;

  perform core.seed_default_number_sequences_for_tenant(v_tenant_id);

  insert into public.tenant_settings (tenant_id, legal_name, email, default_locale)
  values (
    v_tenant_id,
    trim(p_company_name),
    nullif(trim(coalesce(p_company_email, '')), ''),
    coalesce(
      (select default_locale from public.tenant_settings
        where tenant_id = (select tenant_id from public.profiles where id = v_uid)),
      'de'
    )
  );

  insert into public.roles (tenant_id, name)
  values (v_tenant_id, 'admin')
  returning id into v_admin_role_id;

  insert into public.roles (tenant_id, name)
  values (v_tenant_id, 'hr')
  returning id into v_hr_role_id;

  insert into public.user_roles (tenant_id, user_id, role_id)
  values (v_tenant_id, v_uid, v_admin_role_id);

  update public.profiles
  set active_tenant_id = v_tenant_id,
      updated_at = now()
  where id = v_uid;

  return json_build_object(
    'tenant_id', v_tenant_id,
    'tenant_quota', v_quota,
    'tenants_in_use', v_existing + 1,
    'admin_role_id', v_admin_role_id,
    'hr_role_id', v_hr_role_id
  );
end;
$$;

grant execute on function public.create_additional_tenant(text, text) to authenticated;

commit;
