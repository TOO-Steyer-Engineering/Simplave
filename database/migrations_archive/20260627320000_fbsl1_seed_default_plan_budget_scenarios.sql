-- FBSL1: Default plan scenario "Base" per tenant — backfill + auto-seed on new tenants.
-- Fixes tenants created after 20260430140000 when the one-time INSERT had no rows to seed.

CREATE OR REPLACE FUNCTION public.seed_default_plan_budget_scenario_for_tenant(p_tenant uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_tenant IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.finance_plan_budget_scenarios
    WHERE tenant_id = p_tenant
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.finance_plan_budget_scenarios (tenant_id, name, is_default, sort_order)
  VALUES (p_tenant, 'Base', true, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_tenant_seed_plan_budget_scenario()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.seed_default_plan_budget_scenario_for_tenant(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_seed_plan_budget_scenario ON public.tenants;
CREATE TRIGGER trg_tenant_seed_plan_budget_scenario
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_tenant_seed_plan_budget_scenario();

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM public.tenants LOOP
    PERFORM public.seed_default_plan_budget_scenario_for_tenant(r.id);
  END LOOP;
END
$$;

REVOKE ALL ON FUNCTION public.seed_default_plan_budget_scenario_for_tenant(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.seed_default_plan_budget_scenario_for_tenant(uuid) TO authenticated;
