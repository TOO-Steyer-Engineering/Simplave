-- FBSL1: Minimal scenario/version layer on FPBF1 — header table + FK on plan lines.
-- Existing lines map to the per-tenant default scenario ("Base").

CREATE TABLE public.finance_plan_budget_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_fbsl1_scenario_name_len CHECK (char_length(trim(name)) BETWEEN 1 AND 200)
);

COMMENT ON TABLE public.finance_plan_budget_scenarios IS 'FBSL1: Plan-budget scenario/version header; plan lines reference scenario_id. See docs/finance/FBSL1_FINANCE_BUDGET_SCENARIO_LAYER.md';
COMMENT ON COLUMN public.finance_plan_budget_scenarios.is_default IS 'Exactly one default scenario per tenant; canonical base plan version for FBAS1 when no scenario is chosen.';

CREATE UNIQUE INDEX uq_fbsl1_scenarios_one_default_per_tenant
  ON public.finance_plan_budget_scenarios (tenant_id)
  WHERE is_default;

CREATE UNIQUE INDEX uq_fbsl1_scenarios_tenant_name
  ON public.finance_plan_budget_scenarios (tenant_id, name);

CREATE INDEX idx_fbsl1_scenarios_tenant ON public.finance_plan_budget_scenarios(tenant_id);

ALTER TABLE public.finance_plan_budget_scenarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_plan_budget_scenarios_select ON public.finance_plan_budget_scenarios;
DROP POLICY IF EXISTS finance_plan_budget_scenarios_write ON public.finance_plan_budget_scenarios;

CREATE POLICY finance_plan_budget_scenarios_select ON public.finance_plan_budget_scenarios
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_plan_budget_scenarios_write ON public.finance_plan_budget_scenarios
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_plan_budget_scenarios TO authenticated;

DROP TRIGGER IF EXISTS trg_finance_plan_budget_scenarios_updated_at ON public.finance_plan_budget_scenarios;
CREATE TRIGGER trg_finance_plan_budget_scenarios_updated_at
  BEFORE UPDATE ON public.finance_plan_budget_scenarios
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_core_set_updated_at();

-- One default "Base" scenario per tenant (including tenants without plan lines yet).
INSERT INTO public.finance_plan_budget_scenarios (tenant_id, name, is_default, sort_order)
SELECT t.id, 'Base', true, 0
FROM public.tenants t;

ALTER TABLE public.finance_plan_budget_lines
  ADD COLUMN scenario_id uuid REFERENCES public.finance_plan_budget_scenarios(id) ON DELETE RESTRICT;

COMMENT ON COLUMN public.finance_plan_budget_lines.scenario_id IS 'FBSL1: Plan line belongs to this scenario/version; required.';

UPDATE public.finance_plan_budget_lines l
SET scenario_id = s.id
FROM public.finance_plan_budget_scenarios s
WHERE s.tenant_id = l.tenant_id
  AND s.is_default = true
  AND l.scenario_id IS NULL;

ALTER TABLE public.finance_plan_budget_lines
  ALTER COLUMN scenario_id SET NOT NULL;

CREATE INDEX idx_fpbf1_lines_tenant_scenario ON public.finance_plan_budget_lines(tenant_id, scenario_id);

DROP INDEX IF EXISTS public.uq_fpbf1_lines_tenant_period_le_project;
DROP INDEX IF EXISTS public.uq_fpbf1_lines_tenant_period_le_no_project;

CREATE UNIQUE INDEX uq_fpbf1_lines_tenant_scenario_period_le_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id, project_id)
  WHERE project_id IS NOT NULL;

CREATE UNIQUE INDEX uq_fpbf1_lines_tenant_scenario_period_le_no_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id)
  WHERE project_id IS NULL;
