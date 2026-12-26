-- ============================================================
-- Cost Centers: system defaults, i18n catalog, tenant seeding
-- ============================================================

alter table public.cost_centers
  add column if not exists is_system boolean not null default false;

alter table public.cost_centers
  add column if not exists is_default boolean not null default false;

create unique index if not exists uq_cost_centers_tenant_default
  on public.cost_centers (tenant_id)
  where is_default = true;

create table if not exists public.system_cost_centers (
  code text primary key,
  name_default text not null,
  description_default text,
  sort_order int not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.system_cost_center_translations (
  code text not null references public.system_cost_centers(code) on delete cascade,
  locale text not null,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (code, locale)
);

create index if not exists system_cost_center_translations_locale_idx
  on public.system_cost_center_translations(locale);

alter table public.system_cost_centers enable row level security;
alter table public.system_cost_center_translations enable row level security;

drop policy if exists system_cost_centers_read on public.system_cost_centers;
create policy system_cost_centers_read
on public.system_cost_centers
for select
to authenticated
using (true);

drop policy if exists system_cost_center_translations_read on public.system_cost_center_translations;
create policy system_cost_center_translations_read
on public.system_cost_center_translations
for select
to authenticated
using (true);

insert into public.system_cost_centers (code, name_default, description_default, sort_order, is_default)
values
  ('1000', 'Allgemein', 'Standard-Kostenstelle für allgemeine Zuordnungen', 10, true),
  ('2000', 'Verwaltung', 'Verwaltung und interne Services', 20, false),
  ('3000', 'Vertrieb', 'Vertrieb und Kundenakquise', 30, false),
  ('4000', 'Produktion', 'Produktion und operative Leistungserbringung', 40, false)
on conflict (code) do update set
  name_default = excluded.name_default,
  description_default = excluded.description_default,
  sort_order = excluded.sort_order,
  is_default = excluded.is_default,
  updated_at = now();

insert into public.system_cost_center_translations (code, locale, name, description)
select x.code, x.locale, x.name, x.description
from (
  values
    -- 1000 Allgemein / General
    ('1000', 'de', 'Allgemein', 'Standard-Kostenstelle für allgemeine Zuordnungen'),
    ('1000', 'de-DE', 'Allgemein', 'Standard-Kostenstelle für allgemeine Zuordnungen'),
    ('1000', 'de-AT', 'Allgemein', 'Standard-Kostenstelle für allgemeine Zuordnungen'),
    ('1000', 'de-CH', 'Allgemein', 'Standard-Kostenstelle für allgemeine Zuordnungen'),
    ('1000', 'en', 'General', 'Default cost center for general assignments'),
    ('1000', 'en-US', 'General', 'Default cost center for general assignments'),
    ('1000', 'en-GB', 'General', 'Default cost center for general assignments'),
    ('1000', 'fr', 'Général', 'Centre de coût standard pour les affectations générales'),
    ('1000', 'fr-FR', 'Général', 'Centre de coût standard pour les affectations générales'),
    ('1000', 'es', 'General', 'Centro de coste estándar para asignaciones generales'),
    ('1000', 'es-ES', 'General', 'Centro de coste estándar para asignaciones generales'),
    ('1000', 'it', 'Generale', 'Centro di costo predefinito per assegnazioni generali'),
    ('1000', 'it-IT', 'Generale', 'Centro di costo predefinito per assegnazioni generali'),
    ('1000', 'nl', 'Algemeen', 'Standaard kostenplaats voor algemene toewijzingen'),
    ('1000', 'nl-NL', 'Algemeen', 'Standaard kostenplaats voor algemene toewijzingen'),
    ('1000', 'pl', 'Ogólne', 'Domyślne centrum kosztów do ogólnych przypisań'),
    ('1000', 'pl-PL', 'Ogólne', 'Domyślne centrum kosztów do ogólnych przypisań'),
    ('1000', 'ru', 'Общий', 'Стандартный центр затрат для общих назначений'),
    ('1000', 'ru-RU', 'Общий', 'Стандартный центр затрат для общих назначений'),

    -- 2000 Verwaltung / Administration
    ('2000', 'de', 'Verwaltung', 'Verwaltung und interne Services'),
    ('2000', 'de-DE', 'Verwaltung', 'Verwaltung und interne Services'),
    ('2000', 'de-AT', 'Verwaltung', 'Verwaltung und interne Services'),
    ('2000', 'de-CH', 'Verwaltung', 'Verwaltung und interne Services'),
    ('2000', 'en', 'Administration', 'Administration and internal services'),
    ('2000', 'en-US', 'Administration', 'Administration and internal services'),
    ('2000', 'en-GB', 'Administration', 'Administration and internal services'),
    ('2000', 'fr', 'Administration', 'Administration et services internes'),
    ('2000', 'fr-FR', 'Administration', 'Administration et services internes'),
    ('2000', 'es', 'Administración', 'Administración y servicios internos'),
    ('2000', 'es-ES', 'Administración', 'Administración y servicios internos'),
    ('2000', 'it', 'Amministrazione', 'Amministrazione e servizi interni'),
    ('2000', 'it-IT', 'Amministrazione', 'Amministrazione e servizi interni'),
    ('2000', 'nl', 'Administratie', 'Administratie en interne diensten'),
    ('2000', 'nl-NL', 'Administratie', 'Administratie en interne diensten'),
    ('2000', 'pl', 'Administracja', 'Administracja i usługi wewnętrzne'),
    ('2000', 'pl-PL', 'Administracja', 'Administracja i usługi wewnętrzne'),
    ('2000', 'ru', 'Администрация', 'Администрация и внутренние сервисы'),
    ('2000', 'ru-RU', 'Администрация', 'Администрация и внутренние сервисы'),

    -- 3000 Vertrieb / Sales
    ('3000', 'de', 'Vertrieb', 'Vertrieb und Kundenakquise'),
    ('3000', 'de-DE', 'Vertrieb', 'Vertrieb und Kundenakquise'),
    ('3000', 'de-AT', 'Vertrieb', 'Vertrieb und Kundenakquise'),
    ('3000', 'de-CH', 'Vertrieb', 'Vertrieb und Kundenakquise'),
    ('3000', 'en', 'Sales', 'Sales and customer acquisition'),
    ('3000', 'en-US', 'Sales', 'Sales and customer acquisition'),
    ('3000', 'en-GB', 'Sales', 'Sales and customer acquisition'),
    ('3000', 'fr', 'Ventes', 'Ventes et acquisition clients'),
    ('3000', 'fr-FR', 'Ventes', 'Ventes et acquisition clients'),
    ('3000', 'es', 'Ventas', 'Ventas y captación de clientes'),
    ('3000', 'es-ES', 'Ventas', 'Ventas y captación de clientes'),
    ('3000', 'it', 'Vendite', 'Vendite e acquisizione clienti'),
    ('3000', 'it-IT', 'Vendite', 'Vendite e acquisizione clienti'),
    ('3000', 'nl', 'Verkoop', 'Verkoop en klantenwerving'),
    ('3000', 'nl-NL', 'Verkoop', 'Verkoop en klantenwerving'),
    ('3000', 'pl', 'Sprzedaż', 'Sprzedaż i pozyskiwanie klientów'),
    ('3000', 'pl-PL', 'Sprzedaż', 'Sprzedaż i pozyskiwanie klientów'),
    ('3000', 'ru', 'Продажи', 'Продажи и привлечение клиентов'),
    ('3000', 'ru-RU', 'Продажи', 'Продажи и привлечение клиентов'),

    -- 4000 Produktion / Production
    ('4000', 'de', 'Produktion', 'Produktion und operative Leistungserbringung'),
    ('4000', 'de-DE', 'Produktion', 'Produktion und operative Leistungserbringung'),
    ('4000', 'de-AT', 'Produktion', 'Produktion und operative Leistungserbringung'),
    ('4000', 'de-CH', 'Produktion', 'Produktion und operative Leistungserbringung'),
    ('4000', 'en', 'Production', 'Production and operational service delivery'),
    ('4000', 'en-US', 'Production', 'Production and operational service delivery'),
    ('4000', 'en-GB', 'Production', 'Production and operational service delivery'),
    ('4000', 'fr', 'Production', 'Production et prestation opérationnelle'),
    ('4000', 'fr-FR', 'Production', 'Production et prestation opérationnelle'),
    ('4000', 'es', 'Producción', 'Producción y prestación operativa'),
    ('4000', 'es-ES', 'Producción', 'Producción y prestación operativa'),
    ('4000', 'it', 'Produzione', 'Produzione e erogazione operativa'),
    ('4000', 'it-IT', 'Produzione', 'Produzione e erogazione operativa'),
    ('4000', 'nl', 'Productie', 'Productie en operationele dienstverlening'),
    ('4000', 'nl-NL', 'Productie', 'Productie en operationele dienstverlening'),
    ('4000', 'pl', 'Produkcja', 'Produkcja i operacyjna realizacja usług'),
    ('4000', 'pl-PL', 'Produkcja', 'Produkcja i operacyjna realizacja usług'),
    ('4000', 'ru', 'Производство', 'Производство и операционное оказание услуг'),
    ('4000', 'ru-RU', 'Производство', 'Производство и операционное оказание услуг')
) as x(code, locale, name, description)
on conflict (code, locale) do update set
  name = excluded.name,
  description = excluded.description,
  updated_at = now();

create or replace function public.seed_default_cost_centers_for_tenant(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_tenant is null then
    return;
  end if;

  insert into public.cost_centers (
    tenant_id,
    code,
    name,
    description,
    is_active,
    is_system,
    is_default
  )
  select
    p_tenant,
    s.code,
    s.name_default,
    s.description_default,
    true,
    true,
    s.is_default
  from public.system_cost_centers s
  where not exists (
    select 1
    from public.cost_centers cc
    where cc.tenant_id = p_tenant
      and cc.code = s.code
  );
end;
$$;

create or replace function public.seed_default_cost_centers()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    return;
  end if;
  perform public.seed_default_cost_centers_for_tenant(v_tenant);
end;
$$;

create or replace function public.cost_centers_list(p_locale text default null)
returns table (
  id uuid,
  code text,
  name text,
  description text,
  is_system boolean,
  is_default boolean,
  is_active boolean
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_tenant uuid;
  v_locale text;
  v_lang text;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    return;
  end if;

  v_locale := coalesce(nullif(btrim(p_locale), ''), 'de-AT');
  v_lang := lower(split_part(v_locale, '-', 1));

  return query
  select
    cc.id,
    cc.code,
    coalesce(
      (
        select tr.name
        from public.system_cost_center_translations tr
        where tr.code = cc.code
          and tr.locale = v_locale
        limit 1
      ),
      (
        select tr.name
        from public.system_cost_center_translations tr
        where tr.code = cc.code
          and tr.locale = v_lang
        limit 1
      ),
      cc.name
    ) as name,
    coalesce(
      (
        select tr.description
        from public.system_cost_center_translations tr
        where tr.code = cc.code
          and tr.locale = v_locale
        limit 1
      ),
      (
        select tr.description
        from public.system_cost_center_translations tr
        where tr.code = cc.code
          and tr.locale = v_lang
        limit 1
      ),
      cc.description
    ) as description,
    cc.is_system,
    cc.is_default,
    cc.is_active
  from public.cost_centers cc
  where cc.tenant_id = v_tenant
  order by cc.is_default desc, cc.code nulls last, cc.name;
end;
$$;

create or replace function public.bootstrap_seed_planning_and_employee_for_profile(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_display text;
  v_first text;
  v_last text;
  v_code text;
  v_email text;
  v_employee_id uuid;
begin
  select tenant_id, display_name, email
    into v_tenant, v_display, v_email
  from public.profiles
  where id = p_profile_id;

  if v_tenant is null then
    return;
  end if;

  perform public.seed_default_cost_centers_for_tenant(v_tenant);

  if v_email is null or btrim(v_email) = '' then
    select u.email into v_email
    from auth.users u
    where u.id = p_profile_id;

    if v_email is not null and btrim(v_email) <> '' then
      update public.profiles p
      set email = v_email, updated_at = now()
      where p.id = p_profile_id
        and (p.email is null or btrim(p.email) = '');
    end if;
  end if;

  perform public.planning_seed_defaults_for_tenant(v_tenant);

  v_display := coalesce(nullif(btrim(v_display), ''), 'User');

  v_first := nullif(btrim(split_part(v_display, ' ', 1)), '');
  v_last  := nullif(btrim(substr(v_display, length(split_part(v_display, ' ', 1)) + 2)), '');

  if v_first is null then
    v_first := 'User';
  end if;

  if v_last is null then
    v_last := '-';
  end if;

  v_code := 'EMP-' || upper(substr(replace(p_profile_id::text, '-', ''), 1, 8));

  insert into public.employees (
    tenant_id,
    employee_number,
    first_name,
    last_name,
    work_email,
    email,
    code,
    status,
    is_active,
    has_login,
    user_id
  )
  select
    v_tenant,
    null,
    v_first,
    v_last,
    v_email,
    v_email,
    v_code,
    'active',
    true,
    true,
    p_profile_id
  where not exists (
    select 1
    from public.employees e
    where e.tenant_id = v_tenant
      and e.user_id = p_profile_id
  );

  update public.employees e
  set
    last_name = case
      when (e.last_name is null or btrim(e.last_name) = '') then v_last
      else e.last_name
    end,
    email = coalesce(nullif(btrim(e.email), ''), v_email),
    work_email = coalesce(nullif(btrim(e.work_email), ''), v_email),
    updated_at = now()
  where e.tenant_id = v_tenant
    and e.user_id = p_profile_id;

  select e.id into v_employee_id
  from public.employees e
  where e.tenant_id = v_tenant
    and e.user_id = p_profile_id
  limit 1;

  perform public.bootstrap_seed_demo_project_for_tenant(v_tenant, v_employee_id);

  perform public.planning_people_sync_from_employees_for_tenant(v_tenant);
end;
$$;

do $$
declare
  r record;
begin
  for r in select id from public.tenants loop
    perform public.seed_default_cost_centers_for_tenant(r.id);
  end loop;
end
$$;

revoke all on function public.seed_default_cost_centers_for_tenant(uuid) from public;
grant execute on function public.seed_default_cost_centers_for_tenant(uuid) to authenticated;

revoke all on function public.seed_default_cost_centers() from public;
grant execute on function public.seed_default_cost_centers() to authenticated;

revoke all on function public.cost_centers_list(text) from public;
grant execute on function public.cost_centers_list(text) to authenticated;
