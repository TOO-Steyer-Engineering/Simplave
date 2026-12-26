-- FPBF1: Erlaube je Dimension eine Planumsatz-Zeile (≥0) und eine Planausgabe-Zeile (<0).
-- Bisher: nur eine Zeile pro tenant/scenario/period/legal_entity/project → zweite Zeile (Umsatz + Ausgabe) scheiterte mit 23505.

DROP INDEX IF EXISTS public.uq_fpbf1_lines_tenant_scenario_period_le_project;
DROP INDEX IF EXISTS public.uq_fpbf1_lines_tenant_scenario_period_le_no_project;

CREATE UNIQUE INDEX uq_fpbf1_lines_revenue_with_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id, project_id, currency_code)
  WHERE project_id IS NOT NULL AND plan_amount_minor >= 0;

CREATE UNIQUE INDEX uq_fpbf1_lines_expense_with_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id, project_id, currency_code)
  WHERE project_id IS NOT NULL AND plan_amount_minor < 0;

CREATE UNIQUE INDEX uq_fpbf1_lines_revenue_no_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id, currency_code)
  WHERE project_id IS NULL AND plan_amount_minor >= 0;

CREATE UNIQUE INDEX uq_fpbf1_lines_expense_no_project
  ON public.finance_plan_budget_lines (tenant_id, scenario_id, period_start, legal_entity_id, currency_code)
  WHERE project_id IS NULL AND plan_amount_minor < 0;

COMMENT ON INDEX public.uq_fpbf1_lines_revenue_with_project IS
  'FPBF1: max. eine Planumsatz-Zeile (≥0) je Szenario/Monat/Rechtsträger/Projekt/Währung.';
COMMENT ON INDEX public.uq_fpbf1_lines_expense_with_project IS
  'FPBF1: max. eine Planausgabe-Zeile (<0) je Szenario/Monat/Rechtsträger/Projekt/Währung.';
