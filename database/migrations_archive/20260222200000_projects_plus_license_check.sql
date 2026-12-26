-- Projects+ License Check
-- Uses existing has_module(p_module_key) with module_key = 'projects_plus'

CREATE OR REPLACE FUNCTION public.has_projects_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT public.has_module('projects_plus');
$$;

GRANT EXECUTE ON FUNCTION public.has_projects_plus() TO authenticated;
