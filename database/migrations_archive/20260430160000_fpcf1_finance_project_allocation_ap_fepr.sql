-- FPCF1: Kanonische optionale Projekt-Allokation für AP (finance_accounts_payable) und FEPR (employee_payment_run_items).
-- Gleiche public.projects(id)-Referenz wie FPBF1; keine Heuristik — nur explizit gesetztes project_id zählt in BvA/Comparison.

-- AP: optionale Zuordnung zu einem Projekt des Tenants
ALTER TABLE public.finance_accounts_payable
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_finance_ap_tenant_project
  ON public.finance_accounts_payable(tenant_id, project_id)
  WHERE project_id IS NOT NULL;

COMMENT ON COLUMN public.finance_accounts_payable.project_id IS
  'FPCF1: Optionale explizite Projekt-Allokation (Tenant-Konsistenz per Trigger). NULL = nicht projektbezogen; BvA-Projektfilter zählt nur Zeilen mit passendem project_id.';

CREATE OR REPLACE FUNCTION public.finance_accounts_payable_enforce_project_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.project_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = NEW.project_id AND p.tenant_id = NEW.tenant_id
    ) THEN
      RAISE EXCEPTION 'finance_accounts_payable.project_id must reference a project in the same tenant';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_finance_accounts_payable_project_tenant ON public.finance_accounts_payable;
CREATE TRIGGER trg_finance_accounts_payable_project_tenant
  BEFORE INSERT OR UPDATE OF project_id, tenant_id ON public.finance_accounts_payable
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_accounts_payable_enforce_project_tenant();

-- FEPR-Positionen: nur wenn Tabelle bereits existiert (FEPR2-Migration kann später laufen — PLCA1 P4 OP-01).
DO $fpcf1_fepr_items$
BEGIN
  IF to_regclass('public.employee_payment_run_items') IS NOT NULL THEN
    ALTER TABLE public.employee_payment_run_items
      ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_employee_payment_run_items_tenant_project
      ON public.employee_payment_run_items(tenant_id, project_id)
      WHERE project_id IS NOT NULL;

    COMMENT ON COLUMN public.employee_payment_run_items.project_id IS
      'FPCF1: Optionale explizite Projekt-Allokation pro Positionszeile (Tenant-Konsistenz per Trigger). NULL = nicht projektbezogen.';

    CREATE OR REPLACE FUNCTION public.employee_payment_run_items_enforce_tenant()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $fn$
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
    $fn$;
  END IF;
END;
$fpcf1_fepr_items$;
