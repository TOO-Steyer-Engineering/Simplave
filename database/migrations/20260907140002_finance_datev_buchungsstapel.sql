-- File: 20260907140002_finance_datev_buchungsstapel.sql (vorher 20260907140000).
-- Die alte Nummer war doppelt vergeben; auf Servern, die zuerst die andere Migration
-- mit derselben Nummer bekommen haben, lief diese nie. Daher neue Nummer und idempotent:
-- laeuft sie auf einem Server erneut, wo sie schon lief, aendert sie nichts.

BEGIN;

CREATE TABLE IF NOT EXISTS public.finance_datev_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  skr text NOT NULL CHECK (skr IN ('SKR03', 'SKR04')),
  advisor_no text NOT NULL,
  client_no text NOT NULL,
  fiscal_year_start date NOT NULL,
  account_length smallint NOT NULL CHECK (account_length IN (4, 8)),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS public.finance_datev_account_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.finance_datev_targets(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bank', 'expense', 'revenue', 'debtor_base', 'creditor_base')),
  tax_rate_bps integer,
  account text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS finance_datev_account_map_uniq
  ON public.finance_datev_account_map (target_id, kind, COALESCE(tax_rate_bps, -1));

CREATE TABLE IF NOT EXISTS public.finance_datev_bu_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.finance_datev_targets(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('sales', 'purchase')),
  tax_rate_bps integer NOT NULL,
  bu_key text NOT NULL DEFAULT '',
  UNIQUE (target_id, direction, tax_rate_bps)
);

CREATE TABLE IF NOT EXISTS public.finance_datev_export_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.finance_datev_targets(id),
  status text NOT NULL CHECK (status IN ('CREATED', 'GENERATED', 'FAILED')),
  date_from date NOT NULL,
  date_to date NOT NULL,
  include_exported boolean NOT NULL DEFAULT false,
  kinds text[] NOT NULL DEFAULT ARRAY[]::text[],
  lines_total integer NOT NULL DEFAULT 0,
  errors_count integer NOT NULL DEFAULT 0,
  warnings_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS finance_datev_export_runs_tenant_created_idx
  ON public.finance_datev_export_runs (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.finance_datev_export_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_run_id uuid NOT NULL REFERENCES public.finance_datev_export_runs(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('DATEV_EXTF', 'CONTROL_REPORT')),
  file_content text NOT NULL,
  bytes integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.finance_datev_export_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_run_id uuid NOT NULL REFERENCES public.finance_datev_export_runs(id) ON DELETE CASCADE,
  severity text NOT NULL CHECK (severity IN ('ERROR', 'WARNING')),
  code text NOT NULL,
  document_kind text NOT NULL,
  document_id uuid,
  message text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.finance_datev_export_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  export_run_id uuid NOT NULL REFERENCES public.finance_datev_export_runs(id) ON DELETE CASCADE,
  document_kind text NOT NULL,
  document_id uuid NOT NULL,
  UNIQUE (tenant_id, document_kind, document_id)
);

ALTER TABLE public.finance_datev_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_account_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_bu_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_export_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_export_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_export_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_datev_export_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_datev_targets_select ON public.finance_datev_targets;
CREATE POLICY finance_datev_targets_select ON public.finance_datev_targets
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());
DROP POLICY IF EXISTS finance_datev_targets_write ON public.finance_datev_targets;
CREATE POLICY finance_datev_targets_write ON public.finance_datev_targets
  TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

DROP POLICY IF EXISTS finance_datev_account_map_select ON public.finance_datev_account_map;
CREATE POLICY finance_datev_account_map_select ON public.finance_datev_account_map
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());
DROP POLICY IF EXISTS finance_datev_account_map_write ON public.finance_datev_account_map;
CREATE POLICY finance_datev_account_map_write ON public.finance_datev_account_map
  TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

DROP POLICY IF EXISTS finance_datev_bu_map_select ON public.finance_datev_bu_map;
CREATE POLICY finance_datev_bu_map_select ON public.finance_datev_bu_map
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());
DROP POLICY IF EXISTS finance_datev_bu_map_write ON public.finance_datev_bu_map;
CREATE POLICY finance_datev_bu_map_write ON public.finance_datev_bu_map
  TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

DROP POLICY IF EXISTS finance_datev_export_runs_select ON public.finance_datev_export_runs;
CREATE POLICY finance_datev_export_runs_select ON public.finance_datev_export_runs
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());
DROP POLICY IF EXISTS finance_datev_export_runs_write ON public.finance_datev_export_runs;
CREATE POLICY finance_datev_export_runs_write ON public.finance_datev_export_runs
  TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

DROP POLICY IF EXISTS finance_datev_export_files_select ON public.finance_datev_export_files;
CREATE POLICY finance_datev_export_files_select ON public.finance_datev_export_files
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_read()
    )
  );
DROP POLICY IF EXISTS finance_datev_export_files_write ON public.finance_datev_export_files;
CREATE POLICY finance_datev_export_files_write ON public.finance_datev_export_files
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_write()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_write()
    )
  );

DROP POLICY IF EXISTS finance_datev_export_errors_select ON public.finance_datev_export_errors;
CREATE POLICY finance_datev_export_errors_select ON public.finance_datev_export_errors
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_read()
    )
  );
DROP POLICY IF EXISTS finance_datev_export_errors_write ON public.finance_datev_export_errors;
CREATE POLICY finance_datev_export_errors_write ON public.finance_datev_export_errors
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_write()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.finance_datev_export_runs r
      WHERE r.id = export_run_id
        AND r.tenant_id = public.current_tenant_id()
        AND public.finance_core_can_write()
    )
  );

DROP POLICY IF EXISTS finance_datev_export_items_select ON public.finance_datev_export_items;
CREATE POLICY finance_datev_export_items_select ON public.finance_datev_export_items
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());
DROP POLICY IF EXISTS finance_datev_export_items_write ON public.finance_datev_export_items;
CREATE POLICY finance_datev_export_items_write ON public.finance_datev_export_items
  TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_targets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_account_map TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_bu_map TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_export_runs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_export_files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_export_errors TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_datev_export_items TO authenticated;

COMMENT ON TABLE public.finance_datev_targets IS
  'FiBu DATEV Kanzlei-Kopf (Buchungsstapel EXTF). Getrennt von hr_core_datev_targets (LODAS).';

COMMIT;
