-- Personalakte: ein Ordner pro Mitarbeiter unter Personal/ im Unternehmens-Space.
-- storage_path wird automatisch gesetzt; bestehende Zeilen nachziehen.

CREATE OR REPLACE FUNCTION public.hr_core_employee_folder_key(
  p_employee_number text,
  p_first_name text,
  p_last_name text,
  p_id uuid
)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT trim(both '-' from regexp_replace(
    coalesce(nullif(trim(p_employee_number), ''), left(replace(p_id::text, '-', ''), 8))
    || '_'
    || coalesce(nullif(trim(p_last_name), ''), 'Mitarbeiter')
    || CASE
         WHEN coalesce(nullif(trim(p_first_name), ''), '') <> '' THEN '_' || trim(p_first_name)
         ELSE ''
       END,
    '[^[:alnum:]._-]+',
    '-',
    'g'
  ));
$$;

UPDATE public.hr_core_employee_documents d
SET storage_path = 'Personal/' || public.hr_core_employee_folder_key(
  e.employee_number,
  e.first_name,
  e.last_name,
  e.id
)
FROM public.hr_core_employees e
WHERE d.employee_id = e.id
  AND (d.storage_path IS NULL OR btrim(d.storage_path) = '');
