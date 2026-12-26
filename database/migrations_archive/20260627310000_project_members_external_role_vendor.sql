-- Projektmitglieder: Rolle „external“ (Externes Personal) + optionale Lieferanten-Verknüpfung in Meta

ALTER TABLE public.project_members
  DROP CONSTRAINT IF EXISTS project_members_member_role_check;

ALTER TABLE public.project_members
  ADD CONSTRAINT project_members_member_role_check
  CHECK (
    member_role IN (
      'worker',
      'project_lead',
      'site_manager',
      'tpl',
      'pl',
      'bl',
      'Admin',
      'Office',
      'external'
    )
  );

ALTER TABLE public.project_member_meta
  ADD COLUMN IF NOT EXISTS vendor_id uuid REFERENCES finance.vendors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS project_member_meta_vendor_id_idx
  ON public.project_member_meta (tenant_id, vendor_id)
  WHERE vendor_id IS NOT NULL;

COMMENT ON COLUMN public.project_member_meta.vendor_id IS
  'Optional: Finance-Lieferant für externes Personal (member_role = external).';
