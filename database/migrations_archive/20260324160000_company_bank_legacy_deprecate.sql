-- LGR-04: Legacy-Bankfelder fachlich stilllegen (nicht droppen).
-- Die Bootstrap-Migration 20260324121500 liest von tenant_settings + hr_core_legal_entities
-- für den einmaligen Copy; daher keine physischen DROPs.
-- Keine produktive App-Nutzung mehr. company_bank_accounts ist einzige operative Quelle.

COMMENT ON COLUMN public.tenant_settings.bank_iban IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';
COMMENT ON COLUMN public.tenant_settings.bank_bic IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';
COMMENT ON COLUMN public.tenant_settings.bank_name IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';

-- hr_core_legal_entities.bank_*: Bootstrap-Migration liest diese für Copy.
COMMENT ON COLUMN public.hr_core_legal_entities.bank_iban IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';
COMMENT ON COLUMN public.hr_core_legal_entities.bank_bic IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';
COMMENT ON COLUMN public.hr_core_legal_entities.bank_name IS 'LGR deprecated: Keine App-Nutzung. Nur historisch für Bootstrap-Migration.';
