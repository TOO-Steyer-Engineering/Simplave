-- Belegscan: gewählte Erfassung (KI / OCR / manuell) für Retry und UI.

alter table finance.receipt_scans
  add column if not exists extraction_method text
  check (extraction_method is null or extraction_method in ('ai', 'ocr', 'manual'));

comment on column finance.receipt_scans.extraction_method is
  'Gewählte Erfassung: ai (Vision), ocr (Tesseract), manual. Null = Altbestand.';
