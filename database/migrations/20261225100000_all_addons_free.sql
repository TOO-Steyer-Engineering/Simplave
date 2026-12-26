-- Open Source: alle Zusatzmodule sind für jeden Mandanten frei.
-- Marktplatz, Lizenzen und Plätze entfallen; Zugriff regeln nur noch Rollen und Rechte.

BEGIN;

CREATE OR REPLACE FUNCTION public.has_addon_access(p_addon_id text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.current_tenant_id() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.has_module(p_module_key text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.current_tenant_id() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.has_finance_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.current_tenant_id() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.has_projects_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.current_tenant_id() IS NOT NULL;
$$;

COMMIT;
