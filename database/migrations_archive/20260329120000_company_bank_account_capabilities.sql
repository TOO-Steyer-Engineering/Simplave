-- CBNX-02: Company bank account capabilities (1:1 extension for payment/export/SEPA).
-- Tenant-safe via FK to company_bank_accounts (RLS inherited through join).

CREATE TABLE IF NOT EXISTS public.company_bank_account_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id uuid NOT NULL REFERENCES public.company_bank_accounts(id) ON DELETE CASCADE,
  can_receive_incoming boolean NOT NULL DEFAULT true,
  can_send_outgoing boolean NOT NULL DEFAULT true,
  can_use_for_customer_documents boolean NOT NULL DEFAULT true,
  can_use_for_vendor_payments boolean NOT NULL DEFAULT false,
  supports_sepa_credit_transfer boolean NOT NULL DEFAULT false,
  supports_sepa_direct_debit boolean NOT NULL DEFAULT false,
  sepa_creditor_id text NULL,
  export_profile_code text NULL,
  payment_reference_rule text NULL,
  remittance_rule text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT company_bank_account_capabilities_sepa_chk CHECK (
    (supports_sepa_direct_debit = false) OR (supports_sepa_direct_debit = true AND sepa_creditor_id IS NOT NULL AND trim(sepa_creditor_id) <> '')
  ),
  CONSTRAINT company_bank_account_capabilities_uq_account UNIQUE (bank_account_id)
);

CREATE INDEX IF NOT EXISTS idx_company_bank_account_capabilities_account
  ON public.company_bank_account_capabilities(bank_account_id);

CREATE OR REPLACE FUNCTION public.company_bank_account_capabilities_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_account_capabilities_updated_at ON public.company_bank_account_capabilities;
CREATE TRIGGER trg_company_bank_account_capabilities_updated_at
  BEFORE UPDATE ON public.company_bank_account_capabilities
  FOR EACH ROW
  EXECUTE FUNCTION public.company_bank_account_capabilities_set_updated_at();

-- RLS: Use policy through company_bank_accounts tenant
ALTER TABLE public.company_bank_account_capabilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_bank_account_capabilities_tenant ON public.company_bank_account_capabilities;
CREATE POLICY company_bank_account_capabilities_tenant ON public.company_bank_account_capabilities
  FOR ALL TO authenticated
  USING (
    bank_account_id IN (
      SELECT id FROM public.company_bank_accounts
      WHERE tenant_id = public.current_tenant_id()
    )
  )
  WITH CHECK (
    bank_account_id IN (
      SELECT id FROM public.company_bank_accounts
      WHERE tenant_id = public.current_tenant_id()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_bank_account_capabilities TO authenticated;

-- Auto-create default capabilities when new bank account is inserted
CREATE OR REPLACE FUNCTION public.company_bank_account_capabilities_on_account_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.company_bank_account_capabilities (
    bank_account_id,
    can_receive_incoming,
    can_send_outgoing,
    can_use_for_customer_documents,
    can_use_for_vendor_payments,
    supports_sepa_credit_transfer,
    supports_sepa_direct_debit
  ) VALUES (
    NEW.id,
    true,
    true,
    true,
    false,
    false,
    false
  )
  ON CONFLICT (bank_account_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_bank_account_capabilities_on_insert ON public.company_bank_accounts;
CREATE TRIGGER trg_company_bank_account_capabilities_on_insert
  AFTER INSERT ON public.company_bank_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.company_bank_account_capabilities_on_account_insert();

-- Backfill: create capabilities for existing accounts that don't have one
INSERT INTO public.company_bank_account_capabilities (
  bank_account_id,
  can_receive_incoming,
  can_send_outgoing,
  can_use_for_customer_documents,
  can_use_for_vendor_payments,
  supports_sepa_credit_transfer,
  supports_sepa_direct_debit
)
SELECT id, true, true, true, false, false, false
FROM public.company_bank_accounts
WHERE id NOT IN (SELECT bank_account_id FROM public.company_bank_account_capabilities)
ON CONFLICT (bank_account_id) DO NOTHING;
