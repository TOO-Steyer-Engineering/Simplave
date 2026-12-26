-- D20: Document Versioning Fields
-- Adds revision tracking to invoices and offers

ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS revision_number integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_document_id uuid NULL,
  ADD COLUMN IF NOT EXISTS is_current_revision boolean NOT NULL DEFAULT true;

ALTER TABLE public.finance_invoices
  ADD CONSTRAINT fk_invoice_parent_document
  FOREIGN KEY (parent_document_id)
  REFERENCES public.finance_invoices(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_finance_invoices_parent_doc
  ON public.finance_invoices (parent_document_id)
  WHERE parent_document_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_finance_invoices_current_rev
  ON public.finance_invoices (is_current_revision)
  WHERE is_current_revision = true;

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS parent_document_id uuid NULL,
  ADD COLUMN IF NOT EXISTS is_current_revision boolean NOT NULL DEFAULT true;

ALTER TABLE finance.offers
  ADD CONSTRAINT fk_offer_parent_document
  FOREIGN KEY (parent_document_id)
  REFERENCES finance.offers(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_finance_offers_parent_doc
  ON finance.offers (parent_document_id)
  WHERE parent_document_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_finance_offers_current_rev
  ON finance.offers (is_current_revision)
  WHERE is_current_revision = true;
