create table if not exists public.system_planning_type_translations (
  system_type_id uuid not null
    references public.system_planning_types(id) on delete cascade,
  locale text not null,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (system_type_id, locale)
);

create index if not exists system_planning_type_translations_locale_idx
  on public.system_planning_type_translations(locale);

create or replace function public.set_updated_at_system_planning_type_translations()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_set_updated_at_system_planning_type_translations'
  ) then
    create trigger trg_set_updated_at_system_planning_type_translations
    before update on public.system_planning_type_translations
    for each row
    execute function public.set_updated_at_system_planning_type_translations();
  end if;
end $$;

alter table public.system_planning_type_translations enable row level security;

drop policy if exists system_planning_type_translations_read on public.system_planning_type_translations;
create policy system_planning_type_translations_read
on public.system_planning_type_translations
for select
to authenticated
using (true);

-- Seed: Deutsch (Varianten + Basis)
insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'de', label_default
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'de-DE', label_default
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'de-AT', label_default
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'de-CH', label_default
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

-- Seed: Englisch (Basis + Varianten)
insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'en',
  case code
    when 'PROJECT' then 'Project'
    when 'SICK' then 'Sick'
    when 'VACATION' then 'Vacation'
    when 'BUSINESS_TRIP' then 'Business trip'
    when 'TRAINING' then 'Training'
    when 'FLEX' then 'Flex time'
    when 'OFFICE' then 'Office'
    when 'SITE' then 'Site'
    when 'HOME_OFFICE' then 'Home office'
    when 'ABSENCE' then 'Absence'
    else label_default
  end
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'en-GB',
  case code
    when 'PROJECT' then 'Project'
    when 'SICK' then 'Sick'
    when 'VACATION' then 'Vacation'
    when 'BUSINESS_TRIP' then 'Business trip'
    when 'TRAINING' then 'Training'
    when 'FLEX' then 'Flex time'
    when 'OFFICE' then 'Office'
    when 'SITE' then 'Site'
    when 'HOME_OFFICE' then 'Home office'
    when 'ABSENCE' then 'Absence'
    else label_default
  end
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;

insert into public.system_planning_type_translations(system_type_id, locale, label)
select id, 'en-US',
  case code
    when 'PROJECT' then 'Project'
    when 'SICK' then 'Sick'
    when 'VACATION' then 'Vacation'
    when 'BUSINESS_TRIP' then 'Business trip'
    when 'TRAINING' then 'Training'
    when 'FLEX' then 'Flex time'
    when 'OFFICE' then 'Office'
    when 'SITE' then 'Site'
    when 'HOME_OFFICE' then 'Home office'
    when 'ABSENCE' then 'Absence'
    else label_default
  end
from public.system_planning_types
on conflict (system_type_id, locale) do update set label = excluded.label;
