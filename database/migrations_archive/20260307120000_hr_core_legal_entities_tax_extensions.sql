-- =====================================================
-- D3: Extend hr_core_legal_entities for Tax IDs inline editing
-- Adds eori, business_id, other_tax_id, commercial_register
-- =====================================================

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS eori text;

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS business_id text;

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS other_tax_id text;

ALTER TABLE public.hr_core_legal_entities
  ADD COLUMN IF NOT EXISTS commercial_register text;
