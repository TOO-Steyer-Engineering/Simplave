-- =====================================================
-- LEGAL: Adresse in DE/EN-Rechtstexten lokalisieren
-- RU/KZ-Variante bleibt unverändert (мкр. Аса, д. 41, …)
-- =====================================================

UPDATE legal.legal_document_locales
SET
  content_markdown = REPLACE(
    content_markdown,
    'Mikrorayon Asa, dom 41, kv/ofis 33',
    'Microdistrict Musterstraße 1, Büro 33'
  ),
  updated_at = now()
WHERE locale = 'de'
  AND content_markdown LIKE '%Mikrorayon Asa, dom 41, kv/ofis 33%';

UPDATE legal.legal_document_locales
SET
  content_markdown = REPLACE(
    content_markdown,
    'Mikrorayon Asa, dom 41, kv/ofis 33',
    'Musterstraße 1'
  ),
  updated_at = now()
WHERE locale = 'en'
  AND content_markdown LIKE '%Mikrorayon Asa, dom 41, kv/ofis 33%';

UPDATE legal.system_publishers
SET
  street = 'Musterstraße 1',
  updated_at = now()
WHERE code = 'easy_erp'
  AND street = 'Mikrorayon Asa, dom 41, kv/ofis 33';
