-- PLCA1 P3: Nach FEPR2 überschreibt `20260501120000_fepr2_*` die Funktion
-- `employee_payment_run_items_enforce_tenant()` ohne Prüfung von `project_id`.
-- FPCF1 (`20260430160000_fpcf1_*`) enthält die vollständige Variante — hier idempotent wiederherstellen.
-- Zusätzlich: `project_id` sicherstellen, falls die Tabelle erst durch FEPR2 ohne Spalte entstand.

ALTER TABLE public.employee_payment_run_items
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_employee_payment_run_items_tenant_project
  ON public.employee_payment_run_items(tenant_id, project_id)
  WHERE project_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.employee_payment_run_items_enforce_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  r_tenant uuid;
  e_tenant uuid;
BEGIN
  SELECT tenant_id INTO r_tenant FROM public.employee_payment_runs WHERE id = new.run_id;
  IF r_tenant IS NULL THEN
    RAISE EXCEPTION 'run_id not found';
  END IF;
  IF r_tenant <> new.tenant_id THEN
    RAISE EXCEPTION 'run tenant mismatch';
  END IF;
  SELECT tenant_id INTO e_tenant FROM public.hr_core_employees WHERE id = new.employee_id;
  IF e_tenant IS NULL THEN
    RAISE EXCEPTION 'employee_id not found';
  END IF;
  IF e_tenant <> new.tenant_id THEN
    RAISE EXCEPTION 'employee must belong to same tenant';
  END IF;
  IF new.project_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = new.project_id AND p.tenant_id = new.tenant_id
    ) THEN
      RAISE EXCEPTION 'employee_payment_run_items.project_id must reference a project in the same tenant';
    END IF;
  END IF;
  RETURN new;
END;
$$;
