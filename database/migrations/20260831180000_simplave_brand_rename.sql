-- Simplave-Marke: sichtbarer Produktname in Legal-Texten und Publisher-Zeile.
-- Interner Publisher-Code `easy_erp` bleibt (bestehende Relationen).

UPDATE legal.system_publishers
SET brand_name = 'Simplave',
    updated_at = now()
WHERE code = 'easy_erp'
  AND brand_name IS DISTINCT FROM 'Simplave';

UPDATE legal.legal_document_locales
SET title = replace(title, 'EasyERP', 'Simplave'),
    summary = replace(summary, 'EasyERP', 'Simplave'),
    content_markdown = replace(content_markdown, 'EasyERP', 'Simplave'),
    updated_at = now()
WHERE title LIKE '%EasyERP%'
   OR coalesce(summary, '') LIKE '%EasyERP%'
   OR content_markdown LIKE '%EasyERP%';

UPDATE legal.legal_document_sections
SET section_label = replace(section_label, 'EasyERP', 'Simplave'),
    content_markdown = replace(content_markdown, 'EasyERP', 'Simplave'),
    updated_at = now()
WHERE section_label LIKE '%EasyERP%'
   OR content_markdown LIKE '%EasyERP%';
