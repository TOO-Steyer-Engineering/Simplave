-- Seed translations for the 8 base system types:
-- SICK, VACATION, BUSINESS_TRIP, TRAINING, FLEX, OFFICE, SITE, HOME_OFFICE

insert into public.system_planning_type_translations(system_type_id, locale, label)
select s.id, x.locale, x.label
from public.system_planning_types s
join (
  values
    -- RU
    ('ru',    'SICK',          'Больничный'),
    ('ru',    'VACATION',      'Отпуск'),
    ('ru',    'BUSINESS_TRIP', 'Командировка'),
    ('ru',    'TRAINING',      'Обучение'),
    ('ru',    'FLEX',          'Гибкий график'),
    ('ru',    'OFFICE',        'Офис'),
    ('ru',    'SITE',          'Объект'),
    ('ru',    'HOME_OFFICE',   'Домашний офис'),

    ('ru-RU', 'SICK',          'Больничный'),
    ('ru-RU', 'VACATION',      'Отпуск'),
    ('ru-RU', 'BUSINESS_TRIP', 'Командировка'),
    ('ru-RU', 'TRAINING',      'Обучение'),
    ('ru-RU', 'FLEX',          'Гибкий график'),
    ('ru-RU', 'OFFICE',        'Офис'),
    ('ru-RU', 'SITE',          'Объект'),
    ('ru-RU', 'HOME_OFFICE',   'Домашний офис'),

    -- PL
    ('pl',    'SICK',          'Chorobowe'),
    ('pl',    'VACATION',      'Urlop'),
    ('pl',    'BUSINESS_TRIP', 'Delegacja'),
    ('pl',    'TRAINING',      'Szkolenie'),
    ('pl',    'FLEX',          'Elastyczny czas'),
    ('pl',    'OFFICE',        'Biuro'),
    ('pl',    'SITE',          'Budowa'),
    ('pl',    'HOME_OFFICE',   'Praca z domu'),

    ('pl-PL', 'SICK',          'Chorobowe'),
    ('pl-PL', 'VACATION',      'Urlop'),
    ('pl-PL', 'BUSINESS_TRIP', 'Delegacja'),
    ('pl-PL', 'TRAINING',      'Szkolenie'),
    ('pl-PL', 'FLEX',          'Elastyczny czas'),
    ('pl-PL', 'OFFICE',        'Biuro'),
    ('pl-PL', 'SITE',          'Budowa'),
    ('pl-PL', 'HOME_OFFICE',   'Praca z domu'),

    -- ES
    ('es',    'SICK',          'Baja médica'),
    ('es',    'VACATION',      'Vacaciones'),
    ('es',    'BUSINESS_TRIP', 'Viaje de trabajo'),
    ('es',    'TRAINING',      'Formación'),
    ('es',    'FLEX',          'Horario flexible'),
    ('es',    'OFFICE',        'Oficina'),
    ('es',    'SITE',          'Obra'),
    ('es',    'HOME_OFFICE',   'Teletrabajo'),

    ('es-ES', 'SICK',          'Baja médica'),
    ('es-ES', 'VACATION',      'Vacaciones'),
    ('es-ES', 'BUSINESS_TRIP', 'Viaje de trabajo'),
    ('es-ES', 'TRAINING',      'Formación'),
    ('es-ES', 'FLEX',          'Horario flexible'),
    ('es-ES', 'OFFICE',        'Oficina'),
    ('es-ES', 'SITE',          'Obra'),
    ('es-ES', 'HOME_OFFICE',   'Teletrabajo'),

    -- NL
    ('nl',    'SICK',          'Ziek'),
    ('nl',    'VACATION',      'Vakantie'),
    ('nl',    'BUSINESS_TRIP', 'Dienstreis'),
    ('nl',    'TRAINING',      'Training'),
    ('nl',    'FLEX',          'Flexuren'),
    ('nl',    'OFFICE',        'Kantoor'),
    ('nl',    'SITE',          'Bouwplaats'),
    ('nl',    'HOME_OFFICE',   'Thuiswerken'),

    ('nl-NL', 'SICK',          'Ziek'),
    ('nl-NL', 'VACATION',      'Vakantie'),
    ('nl-NL', 'BUSINESS_TRIP', 'Dienstreis'),
    ('nl-NL', 'TRAINING',      'Training'),
    ('nl-NL', 'FLEX',          'Flexuren'),
    ('nl-NL', 'OFFICE',        'Kantoor'),
    ('nl-NL', 'SITE',          'Bouwplaats'),
    ('nl-NL', 'HOME_OFFICE',   'Thuiswerken'),

    -- FR
    ('fr',    'SICK',          'Maladie'),
    ('fr',    'VACATION',      'Congés'),
    ('fr',    'BUSINESS_TRIP', 'Déplacement pro'),
    ('fr',    'TRAINING',      'Formation'),
    ('fr',    'FLEX',          'Horaires flexibles'),
    ('fr',    'OFFICE',        'Bureau'),
    ('fr',    'SITE',          'Chantier'),
    ('fr',    'HOME_OFFICE',   'Télétravail'),

    ('fr-FR', 'SICK',          'Maladie'),
    ('fr-FR', 'VACATION',      'Congés'),
    ('fr-FR', 'BUSINESS_TRIP', 'Déplacement pro'),
    ('fr-FR', 'TRAINING',      'Formation'),
    ('fr-FR', 'FLEX',          'Horaires flexibles'),
    ('fr-FR', 'OFFICE',        'Bureau'),
    ('fr-FR', 'SITE',          'Chantier'),
    ('fr-FR', 'HOME_OFFICE',   'Télétravail'),

    -- IT
    ('it',    'SICK',          'Malattia'),
    ('it',    'VACATION',      'Ferie'),
    ('it',    'BUSINESS_TRIP', 'Trasferta'),
    ('it',    'TRAINING',      'Formazione'),
    ('it',    'FLEX',          'Orario flessibile'),
    ('it',    'OFFICE',        'Ufficio'),
    ('it',    'SITE',          'Cantiere'),
    ('it',    'HOME_OFFICE',   'Lavoro da casa'),

    ('it-IT', 'SICK',          'Malattia'),
    ('it-IT', 'VACATION',      'Ferie'),
    ('it-IT', 'BUSINESS_TRIP', 'Trasferta'),
    ('it-IT', 'TRAINING',      'Formazione'),
    ('it-IT', 'FLEX',          'Orario flessibile'),
    ('it-IT', 'OFFICE',        'Ufficio'),
    ('it-IT', 'SITE',          'Cantiere'),
    ('it-IT', 'HOME_OFFICE',   'Lavoro da casa')
) as x(locale, code, label)
  on x.code = s.code
on conflict (system_type_id, locale)
do update set
  label = excluded.label,
  updated_at = now();
