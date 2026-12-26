-- D11: Mehrrechtsträger-Vorbereitung
-- Optionale legal_entity_id für projects und finance_invoices

-- projects: optionaler Standard-Rechtsträger pro Projekt
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'projects_legal_entity_id_fkey'
      AND table_schema = 'public' AND table_name = 'projects'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'legal_entity_id'
  ) THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_legal_entity_id_fkey
      FOREIGN KEY (legal_entity_id) REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_projects_legal_entity
  ON public.projects(legal_entity_id) WHERE legal_entity_id IS NOT NULL;

-- finance_invoices: optionale explizite Rechtsträger-Bindung
ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'finance_invoices_legal_entity_id_fkey'
      AND table_schema = 'public' AND table_name = 'finance_invoices'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'finance_invoices' AND column_name = 'legal_entity_id'
  ) THEN
    ALTER TABLE public.finance_invoices
      ADD CONSTRAINT finance_invoices_legal_entity_id_fkey
      FOREIGN KEY (legal_entity_id) REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finance_invoices_legal_entity
  ON public.finance_invoices(legal_entity_id) WHERE legal_entity_id IS NOT NULL;
