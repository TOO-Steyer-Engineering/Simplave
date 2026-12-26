-- FPBF1: Kanonische monetäre Plan-/Budget-Foundation (Option A, FPBF0).
-- Zeitraum (Kalendermonat) + Rechtsträger + optional Projekt + optional Kostenstelle; ein Betrag pro Zeile.

CREATE TABLE public.finance_plan_budget_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  legal_entity_id uuid NOT NULL REFERENCES public.hr_core_legal_entities(id) ON DELETE RESTRICT,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE SET NULL,
  plan_amount_minor bigint NOT NULL,
  currency_code text NOT NULL DEFAULT 'EUR',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_fpbf1_period_calendar_month_start CHECK (period_start = (date_trunc('month', period_start))::date),
  CONSTRAINT chk_fpbf1_currency_len CHECK (char_length(currency_code) = 3)
);

COMMENT ON TABLE public.finance_plan_budget_lines IS 'FPBF1: Kanonische monetäre Plan-/Budget-Zeilen (Soll-Quelle). Kein Budget-vs-Ist; siehe docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md';
COMMENT ON COLUMN public.finance_plan_budget_lines.period_start IS 'Erster Tag des Kalendermonats (Planperiode).';
COMMENT ON COLUMN public.finance_plan_budget_lines.plan_amount_minor IS 'Geplanter Betrag in Minor Units; Vorzeichen erlaubt (z. B. Erlös vs. Aufwand) — FBAS-Vergleichslogik folgt gesondert.';
COMMENT ON COLUMN public.finance_plan_budget_lines.cost_center_id IS 'Struktureller Anknüpfungspunkt für spätere Kosten-/Forecast-Erweiterungen; keine Forecast-Logik in FPBF1.';

CREATE INDEX idx_fpbf1_lines_tenant_period ON public.finance_plan_budget_lines(tenant_id, period_start);
CREATE INDEX idx_fpbf1_lines_tenant_legal ON public.finance_plan_budget_lines(tenant_id, legal_entity_id);
CREATE INDEX idx_fpbf1_lines_tenant_project ON public.finance_plan_budget_lines(tenant_id, project_id) WHERE project_id IS NOT NULL;

CREATE UNIQUE INDEX uq_fpbf1_lines_tenant_period_le_project
  ON public.finance_plan_budget_lines (tenant_id, period_start, legal_entity_id, project_id)
  WHERE project_id IS NOT NULL;

CREATE UNIQUE INDEX uq_fpbf1_lines_tenant_period_le_no_project
  ON public.finance_plan_budget_lines (tenant_id, period_start, legal_entity_id)
  WHERE project_id IS NULL;

ALTER TABLE public.finance_plan_budget_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_plan_budget_lines_select ON public.finance_plan_budget_lines;
DROP POLICY IF EXISTS finance_plan_budget_lines_write ON public.finance_plan_budget_lines;
DROP POLICY IF EXISTS finance_plan_budget_lines_select_project_scope ON public.finance_plan_budget_lines;

CREATE POLICY finance_plan_budget_lines_select ON public.finance_plan_budget_lines
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_plan_budget_lines_write ON public.finance_plan_budget_lines
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

-- Read-only: Projektmitglieder sehen Zeilen mit project_id für ihr Projekt (ohne Finance-Leserecht).
CREATE POLICY finance_plan_budget_lines_select_project_scope ON public.finance_plan_budget_lines
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND project_id IS NOT NULL
    AND public.projects_core_can_read()
    AND EXISTS (
      SELECT 1
      FROM public.hr_core_employees e
      INNER JOIN public.project_members pm
        ON pm.employee_id = e.id
       AND pm.tenant_id = finance_plan_budget_lines.tenant_id
      WHERE e.user_id = auth.uid()
        AND pm.project_id = finance_plan_budget_lines.project_id
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_plan_budget_lines TO authenticated;

DROP TRIGGER IF EXISTS trg_finance_plan_budget_lines_updated_at ON public.finance_plan_budget_lines;
CREATE TRIGGER trg_finance_plan_budget_lines_updated_at
  BEFORE UPDATE ON public.finance_plan_budget_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_core_set_updated_at();
